export const infBulkGuard = (editor) => {
  if (editor.__infBulkGuardInstalled) return;
  editor.__infBulkGuardInstalled = true;

  const safe = (fn, fallback) => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };

  const HEAVY_EVENTS = new Set([
    "component:create",
    "component:add",
    "component:remove",
    "component:update",
    "component:update:components",
    "component:clone",
  ]);

  const MUTE_EVENTS = new Set([
    "component:create",
    "component:add",
    "component:remove",
    "component:update",
    "component:update:components",
    "component:clone",
    "component:hovered",
    "component:selected",
  ]);

  let guardActive = false;
  let manualBulkDepth = 0;
  let autoBulk = false;
  let burstCount = 0;
  let burstTimer = null;
  let endTimer = null;
  let autosaveWas = false;

  const dirtyDrop = new Set();

  const isBulk = () =>
    manualBulkDepth > 0 || autoBulk || Boolean(editor.__infBulk);

  const addBulkClass = () => {
    document.body.classList.add("inf-bulk-operation");
    safe(() => editor.Canvas?.getBody?.()?.classList.add("inf-bulk-operation"));
  };

  const removeBulkClass = () => {
    document.body.classList.remove("inf-bulk-operation");
    safe(() => editor.Canvas?.getBody?.()?.classList.remove("inf-bulk-operation"));
  };

  const markDropDirty = (model) => {
    if (!model) return;
    if (safe(() => model.get?.("type"), "") === "wrapper") return;
    dirtyDrop.add(model);
  };

  const collectDropFromEvent = (eventName, args) => {
    const model = args?.[0];
    if (!model) return;

    if (eventName === "component:create") {
      markDropDirty(model);
    }

    if (eventName === "component:add") {
      markDropDirty(model);
      markDropDirty(safe(() => model.parent?.(), null));
    }

    if (eventName === "component:remove") {
      markDropDirty(safe(() => model.parent?.(), null));
    }

    if (eventName === "component:update:components") {
      markDropDirty(model);
    }
  };

  const isSvgModel = (model) => {
    if (!model || !model.tagName) return false;
    if (model.tagName.toLowerCase() === "svg") return true;

    let parent = safe(() => model.parent?.(), null);
    let guard = 0;

    while (parent && guard < 100) {
      if (parent.tagName && parent.tagName.toLowerCase() === "svg") {
        return true;
      }

      parent = safe(() => parent.parent?.(), null);
      guard += 1;
    }

    return false;
  };

  const flushDropDirty = () => {
    const models = Array.from(dirtyDrop);
    dirtyDrop.clear();

    if (!models.length) return;

    models.forEach((model) => {
      safe(() => {
        if (!model) return;

        if (isSvgModel(model)) {
          if (safe(() => model.hasClass?.("drop"), false)) {
            model.removeClass(["drop"]);
          }

          if (safe(() => model.get("droppable"), false) !== false) {
            model.set({ droppable: false });
          }

          return;
        }

        const childCount = safe(() => {
          const comps = model.components?.();
          return comps?.models?.length ?? comps?.length ?? 0;
        }, 0);

        const hasDrop = safe(() => model.hasClass?.("drop"), false);
        const droppable = safe(() => model.get("droppable"), true) !== false;
        const shouldHaveDrop = droppable && childCount === 0;

        if (shouldHaveDrop && !hasDrop) {
          model.addClass(["drop"]);
        } else if (!shouldHaveDrop && hasDrop) {
          model.removeClass(["drop"]);
        }
      }, undefined);
    });
  };

  const startBulk = () => {
    if (manualBulkDepth++ === 0) {
      editor.__infBulk = true;
      autosaveWas = safe(() => editor.Storage?.getAutosave?.(), false);
      safe(() => editor.Storage?.setAutosave?.(false));
      addBulkClass();
    }

    clearTimeout(endTimer);
  };

  const scheduleBulkEnd = (delay = 120) => {
    clearTimeout(endTimer);

    endTimer = setTimeout(() => {
      manualBulkDepth = 0;
      autoBulk = false;
      burstCount = 0;
      editor.__infBulk = false;

      safe(() => editor.Storage?.setAutosave?.(autosaveWas));
      removeBulkClass();

      flushDropDirty();

      safe(() => editor.refresh?.({ tools: true }));
      safe(() => editor.Canvas?.refresh?.({ spots: true }));
    }, delay);
  };

  const endBulk = () => {
    if (--manualBulkDepth > 0) return;
    manualBulkDepth = 0;
    scheduleBulkEnd(80);
  };

  const withBulk = (fn) => {
    startBulk();

    let result;

    try {
      result = fn();
    } catch (error) {
      endBulk();
      throw error;
    }

    if (result && typeof result.then === "function") {
      return result.finally(() => endBulk());
    }

    endBulk();
    return result;
  };

  const activateGuard = () => {
    guardActive = true;
  };

  editor.on("component:selected", activateGuard);
  editor.on("canvas:frame:load", () => setTimeout(activateGuard, 400));
  setTimeout(activateGuard, 1200);

  const originalTrigger = editor.trigger;

  editor.trigger = function (eventName, ...args) {
    if (editor.infLoading || (!guardActive && !isBulk())) {
      return originalTrigger.apply(this, [eventName, ...args]);
    }

    if (HEAVY_EVENTS.has(eventName)) {
      collectDropFromEvent(eventName, args);

      if (!isBulk()) {
        burstCount += 1;

        clearTimeout(burstTimer);
        burstTimer = setTimeout(() => {
          burstCount = 0;
        }, 80);

        if (burstCount >= 8) {
          autoBulk = true;
          editor.__infBulk = true;
          autosaveWas = safe(() => editor.Storage?.getAutosave?.(), false);
          safe(() => editor.Storage?.setAutosave?.(false));
          addBulkClass();
        }
      }

      if (isBulk()) {
        scheduleBulkEnd(120);

        if (MUTE_EVENTS.has(eventName)) {
          return this;
        }
      }
    }

    return originalTrigger.apply(this, [eventName, ...args]);
  };

  const patchCommands = () => {
    const commandNames = [
      "core:copy",
      "core:paste",
      "core:clone",
      "core:component-delete",
      "tlb-delete",
    ];

    commandNames.forEach((commandName) => {
      const command = safe(() => editor.Commands.get(commandName), null);
      if (!command || command.__infBulkGuardWrapped) return;

      const originalRun = command.run;
      if (typeof originalRun !== "function") return;

      command.run = function (...args) {
        return withBulk(() => originalRun.apply(this, args));
      };

      command.__infBulkGuardWrapped = true;
    });
  };

  const patchComponentPrototype = () => {
    const Model = safe(
      () => editor.DomComponents?.getType?.("default")?.model,
      null
    );

    if (!Model || Model.__infBulkGuardPatched) return;

    const proto = Model.prototype;

    const originalClone = proto.clone;
    const originalRemove = proto.remove;

    if (typeof originalClone === "function") {
      proto.clone = function (...args) {
        return withBulk(() => originalClone.apply(this, args));
      };
    }

    if (typeof originalRemove === "function") {
      proto.remove = function (...args) {
        return withBulk(() => originalRemove.apply(this, args));
      };
    }

    Model.__infBulkGuardPatched = true;
  };

  patchCommands();
  patchComponentPrototype();

  editor.on("load", () => {
    patchCommands();
    patchComponentPrototype();
  });
};