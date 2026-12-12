// Narrow registry for renderer UI state that MCP may read or change.
// It is module-scoped and mounted once from App.jsx. MCP never receives atom
// names or arbitrary values: only stable IDs and open/close/toggle modes.

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useRecoilCallback } from "recoil";

import editorCapabilities from "../../mcp/src/editor-capabilities.json" with { type: "json" };
import {
  modalDataState,
  showComponentsInLeftPanelState,
  showCrtModalState,
  showCustomModalState,
  showPreviewState,
  showUpdateDialogState,
  showWpTokensPickerState,
} from "@/helpers/atoms";
import { activateDialogState } from "@/hooks/useActivateDialog";
import { mcpDialogState } from "@/hooks/useMcpDialog";
import { planLimitDialogState } from "@/hooks/usePlanLimitDialog";

let activeRegistry = null;

export function registerMcpUiRegistry(registry) {
  activeRegistry = registry;
  return () => {
    if (activeRegistry === registry) activeRegistry = null;
  };
}

export function getMcpUiRegistry() {
  return activeRegistry;
}

function modeValue(current, mode) {
  if (mode === "open") return true;
  if (mode === "close") return false;
  return !current;
}

export function useMcpUiRegistry() {
  const navigate = useNavigate();

  const readAtom = useRecoilCallback(
    ({ snapshot }) =>
      async (atom) =>
        await snapshot.getPromise(atom),
    [],
  );

  const writeAtom = useRecoilCallback(
    ({ set }) =>
      (atom, value) =>
        set(atom, value),
    [],
  );

  useEffect(() => {
    const panelSpecs = editorCapabilities.panels;
    const panelIds = new Set(panelSpecs.map((item) => item.id));
    const topLevel = new Set(["layers", "animationsBuilder", "stylesBuilder", "viewPanel"]);
    const viewGroups = new Set(["wordpress", "themesBuilder", "aiBuilder", "console"]);

    const routeFor = (id) => panelSpecs.find((item) => item.id === id)?.route || null;

    const getPanelState = async (id) => {
      if (!panelIds.has(id)) throw new Error(`Unknown panel: ${id}`);
      if (id === "preview") return { id, open: Boolean(await readAtom(showPreviewState)) };
      if (id === "customModal") return { id, open: Boolean(await readAtom(showCustomModalState)) };
      const components = (await readAtom(showComponentsInLeftPanelState)) || {};
      if (topLevel.has(id)) return { id, open: Boolean(components[id]) };
      if (viewGroups.has(id)) {
        return {
          id,
          open: components.views?.viewKey === id && Boolean(components.viewPanel),
          activeView: components.views?.viewKey || "",
        };
      }
      if (id.includes(".")) {
        const [viewKey, panelKey] = id.split(".");
        const panel = components.views?.[viewKey]?.panels?.[panelKey];
        return {
          id,
          open: Boolean(panel?.show),
          activeView: components.views?.viewKey || "",
        };
      }
      return { id, open: false, route: routeFor(id) };
    };

    const setPanelState = async (id, mode) => {
      if (!panelIds.has(id)) throw new Error(`Unknown panel: ${id}`);
      if (!["open", "close", "toggle"].includes(mode)) {
        throw new Error(`Invalid panel mode: ${mode}`);
      }

      if (id === "preview") {
        const next = modeValue(Boolean(await readAtom(showPreviewState)), mode);
        writeAtom(showPreviewState, next);
        return { id, mode, open: next };
      }

      if (id === "customModal") {
        const next = modeValue(Boolean(await readAtom(showCustomModalState)), mode);
        writeAtom(showCustomModalState, next);
        return { id, mode, open: next };
      }

      if (topLevel.has(id)) {
        const current = (await readAtom(showComponentsInLeftPanelState)) || {};
        const next = modeValue(Boolean(current[id]), mode);
        writeAtom(showComponentsInLeftPanelState, { ...current, [id]: next });
        return { id, mode, open: next };
      }

      if (viewGroups.has(id)) {
        const current = (await readAtom(showComponentsInLeftPanelState)) || {};
        const isActive = current.views?.viewKey === id;
        let nextOpen;
        if (mode === "toggle") nextOpen = isActive ? !current.viewPanel : true;
        else if (mode === "close") nextOpen = isActive ? false : Boolean(current.viewPanel);
        else nextOpen = true;
        writeAtom(showComponentsInLeftPanelState, {
          ...current,
          layers: false,
          animationsBuilder: false,
          stylesBuilder: false,
          viewPanel: nextOpen,
          views: { ...current.views, viewKey: id },
        });
        return { id, mode, open: nextOpen, activeView: id };
      }

      if (id.includes(".")) {
        const [viewKey, panelKey] = id.split(".");
        const current = (await readAtom(showComponentsInLeftPanelState)) || {};
        const panels = current.views?.[viewKey]?.panels || {};
        if (!(panelKey in panels)) throw new Error(`Unknown view panel: ${id}`);
        const next = modeValue(Boolean(panels[panelKey]?.show), mode);
        writeAtom(showComponentsInLeftPanelState, {
          ...current,
          viewPanel: next || Boolean(current.viewPanel),
          views: {
            ...current.views,
            viewKey,
            [viewKey]: {
              ...current.views[viewKey],
              panels: {
                ...panels,
                [panelKey]: { ...panels[panelKey], show: next },
              },
            },
          },
        });
        return { id, mode, open: next, activeView: viewKey };
      }

      const route = routeFor(id);
      if (!route) throw new Error(`Panel has no route: ${id}`);
      navigate(route);
      return { id, mode, open: true, route };
    };

    const modalSpecs = editorCapabilities.modals;
    const modalsById = new Map(modalSpecs.map((item) => [item.id, item]));
    const getActiveModalState = async () => {
      const open = Boolean(await readAtom(showCustomModalState));
      if (!open) {
        return { open: false, id: null, title: "", command: "" };
      }
      const data = (await readAtom(modalDataState)) || {};
      const matchedByCommand = modalSpecs.find(
        (item) => item.command === data.mcpCommand,
      );
      const id = data.mcpId || matchedByCommand?.id || "";
      const spec = id ? modalsById.get(id) : null;
      return {
        open: true,
        id: id || null,
        title: data.mcpTitle || spec?.label || "",
        command: data.mcpCommand || spec?.command || "",
      };
    };

    const dialogAtoms = {
      mcpServer: mcpDialogState,
      licenseActivation: activateDialogState,
      update: showUpdateDialogState,
      createSite: showCrtModalState,
      wpTokensPicker: showWpTokensPickerState,
    };
    const dialogIds = new Set(editorCapabilities.dialogs.map((item) => item.id));

    const getDialogState = async (id) => {
      if (!dialogIds.has(id)) throw new Error(`Unknown dialog: ${id}`);
      if (id === "planLimit") {
        return { id, open: Boolean((await readAtom(planLimitDialogState))?.open) };
      }
      return { id, open: Boolean(await readAtom(dialogAtoms[id])) };
    };

    const setDialogState = async (id, mode) => {
      if (!dialogIds.has(id)) throw new Error(`Unknown dialog: ${id}`);
      if (!["open", "close", "toggle"].includes(mode)) {
        throw new Error(`Invalid dialog mode: ${mode}`);
      }
      if (id === "planLimit") {
        const current = (await readAtom(planLimitDialogState)) || {};
        const next = modeValue(Boolean(current.open), mode);
        writeAtom(planLimitDialogState, {
          ...current,
          open: next,
          feature: current.feature || "this feature",
          currentPlan: current.currentPlan || "Free",
          limit: current.limit,
        });
        return { id, mode, open: next };
      }
      const atom = dialogAtoms[id];
      const next = modeValue(Boolean(await readAtom(atom)), mode);
      writeAtom(atom, next);
      return { id, mode, open: next };
    };

    const registry = Object.freeze({
      getPanelState,
      setPanelState,
      getDialogState,
      setDialogState,
      getModalState: async () => Boolean(await readAtom(showCustomModalState)),
      getActiveModalState,
      navigate: (target) => {
        if (typeof target !== "string" || !target) throw new Error("Invalid navigation target.");
        navigate(target);
        return { navigated: true, target };
      },
    });

    return registerMcpUiRegistry(registry);
  }, [navigate, readAtom, writeAtom]);
}
