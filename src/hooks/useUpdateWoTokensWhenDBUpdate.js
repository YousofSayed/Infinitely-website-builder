
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { db } from "@/helpers/db";
import { doInWordpress } from "@/helpers/functions";
import { useEditorMaybe } from "@grapesjs/react";
import { useLiveQuery } from "dexie-react-hooks";
import React, { useEffect, useMemo } from "react";

export const useUpdateWoTokensWhenDBUpdate = () => {
  const editor = useEditorMaybe();

  // Observe projects through Dexie.
  const projects = useLiveQuery(
    () => db.projects.toArray()
  );

  // Build a signature using ONLY the properties you care about.
  const projectsSignature = useMemo(() => {
    if (projects === undefined) return undefined;

    return JSON.stringify(
      projects.map(({
        id,
        name,
        queries,
        conditions,
        fonts,
        themes,
      }) => ({
        id,
        name,
        queries,
        conditions,
        fonts,
        themes,
      }))
    );
  }, [projects]);

  // Trigger only when the selected properties change.
  useEffect(() => {
    if (!editor || projectsSignature === undefined) return;

    doInWordpress(() => {
      editor.trigger(InfinitelyEvents.tokens.update);
    });
  }, [editor, projectsSignature]);
};
