import { refType } from "@/helpers/jsDocs";
import { Details } from "@/components/Editor/Protos/Details";
import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useEditorMaybe } from "@grapesjs/react";
import { cloneDeep } from "lodash";
import { getCurrentPlan } from "@/api/license.api";

function removeAllEvents(element) {
  const clone = element.cloneNode(true);
  element.replaceWith(clone);
  return clone;
}

/**
 *
 * @param {{label : string , blocks : import("@/helpers/types").InfinitelyBlock[]}} param0
 * @returns
 */
export const DetailsForBlocks = ({ label, blocks }) => {
  const [isShow, setIsShow] = useState(false);
  const blocksContainerRef = useRef();
  const editor = useEditorMaybe();

  useEffect(() => {
    if (!blocksContainerRef.current) return;
    if (!editor) return;

    blocksContainerRef.current
      .querySelectorAll(`*`)
      .forEach((el) => el.remove());
    blocksContainerRef.current.innerHTML = "";

    const fragment = document.createDocumentFragment();
    const plan = getCurrentPlan();

    for (const block of cloneDeep(blocks)) {

      let renderedBlock = editor.Blocks.render(cloneDeep(block), {
        external: true,
      });

      if (renderedBlock && !(block.type ==='symbol' || block.type ==='template')) {
        if (
          !plan.features.blocks
          .map((f) => f.toLowerCase())
          .includes(block.category?.toLowerCase())
        ) {
          renderedBlock = removeAllEvents(renderedBlock);
          // renderedBlock.style.pointerEvents = "none";
          // renderedBlock.style.opacity = ".7";
          renderedBlock.classList.add("disable-item");
          renderedBlock.title = `${block.category} category is disabled in your plan`;
        }

      }
      fragment.appendChild(renderedBlock);
    }

    blocksContainerRef.current.appendChild(fragment);
  }, [blocksContainerRef.current, blocks, editor]);

  return (
    // <AccordionItem title={label} setIsShow={setIsShow}>
    <section
      id={label}
      ref={blocksContainerRef}
      className=" grid custom-grid-col p-2 bg-surface-secondary rounded-lg"
    ></section>
    // </AccordionItem>
  );
};
