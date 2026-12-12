import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { layersType, refType } from "@/helpers/jsDocs";
import { Layer } from "@/components/Editor/Protos/Layer";
import { useEditorMaybe } from "@grapesjs/react";
// import { For } from "million/react";
import React, { memo, useEffect, useRef, useState } from "react";

/**
 *
 * @param {import('grapesjs').Component} cmp
 * @returns  {{
 *   id: string,
 *   type: string,
 *   name: string,
 *   attributes: object,
 *   childs: import('grapesjs').Component[],
 *   props: Partial<import('grapesjs').ComponentProperties>,
 *   tagName: string,
 * }}
 */
const getLayerData = (cmp = null) => {
  const layerDataChilds = cmp
    .components()
    .models.map((child) => getLayerData(child));

  return {
    id: cmp.getId(),
    type: cmp.getType(),
    name: cmp.getName(),
    attributes: cmp.getAttributes(),
    childs: layerDataChilds,
    props: cmp.props(),
    tagName: cmp.tagName,
  };
};

/**
 * PERFORMANCE NOTES:
 *
 * - We store layer ids, not component objects.
 * - We do NOT pass the whole layers array into every Layer.
 * - Layer is memoized and only receives stable props.
 */
export const Layers = memo(() => {
  const editor = useEditorMaybe();

  const layerSecRef = useRef(refType);
  const layerstRef = useRef(refType);

  const [layers, setLayers] = useState(layersType);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!editor) return;
    let layerFrame = 0;

    const updateLayers = () => {
      cancelAnimationFrame(layerFrame);
      layerFrame = requestAnimationFrame(() => {
        // alert("update layers");
        // console.log("layers data : ", getLayerData(editor.getWrapper()));

        setLayers([editor.getWrapper().getId()]);
        setTick((tick) => tick + 1);
        // alert("update layers");
      });
    };

    updateLayers();

    const laterRemove = (cmp) => {
      console.log('layers data' , cmp);
      
    };

    editor.on("component:add", updateLayers);
    editor.on("component:remove", updateLayers);
    editor.on("page:select", updateLayers);
    editor.on("undo", updateLayers);
    editor.on("redo", updateLayers);
    editor.on(InfinitelyEvents.layers.update, updateLayers);
    editor.on(InfinitelyEvents.storage.loadEnd, updateLayers);

    editor.on("component:remove",laterRemove);

    return () => {
      cancelAnimationFrame(layerFrame);
      editor.off("component:add", updateLayers);
      editor.off("component:remove", updateLayers);
      editor.off("page:select", updateLayers);
      editor.off("undo", updateLayers);
      editor.off("redo", updateLayers);
      editor.off(InfinitelyEvents.layers.update, updateLayers);
      editor.off(InfinitelyEvents.storage.loadEnd, updateLayers);

      editor.off("component:remove", laterRemove);
    };
  }, [editor]);

  return (
    <section
      id="layers"
      className="h-full overflow-y-auto overflow-x-auto hideScrollBar"
      ref={layerSecRef}
    >
      <main id="layer-wrapper" className="h-full">
        {/* <For each={layers}>
          {(item, i) => {
            const layerId = item;

            return (
              <Layer
                setLayers={setLayers}
                layerId={layerId}
                layersRef={layerstRef}
                index={i}
                key={layerId}
                tick={tick}
              />
            );
          }}
        </For> */}

        {layers.map((layerId, i) => (
          <Layer
            setLayers={setLayers}
            layerId={layerId}
            layersRef={layerstRef}
            index={i}
            key={layerId}
            tick={tick}
          />
        ))}
      </main>
    </section>
  );
});
