import { refType } from "@/helpers/jsDocs";
import { Loader } from "@/components/Loader";
import { VirtosuoVerticelWrapper } from "@/components/Protos/VirtosuoVerticelWrapper";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { HighlightContentEditable } from "@/components/Editor/Protos/HighlightContentEditable";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import { Virtuoso } from "react-virtuoso";

export const Menu = ({
  id,
  keywords = [],
  className = "",
  choosenKeyword = "",
  currentChoose = 0,
  menuRef,
  editorRef,
  isOpen = false,
  isDynamic = false,
  isFetchingNext = false,
  innerStt = "",
  onInput = (ev) => {},
  onKeyDown = (ev) => {},
  onInputClick = (ev) => {},
  onMenuScroll = (ev) => {},
  onScrollEnd = () => {},
  placeholder = "",
  dynamicInputClassName = "",
  onItemClicked,
  mcpOptionId,
  i,
}) => {
  const getStr = (item) =>
    typeof item === "string" ? item : item?.value || "";
  const getIcon = (item) => (typeof item === "string" ? null : item?.icon);
  const getTitle = (item) =>
    typeof item === "string" ? item : item?.title || item?.value || "";

  const refs = useRef([]);
  const listRef = useRef();
  // const [animatRef] = useAutoAnimate();

  const safeKeywords = useMemo(
    () => keywords.filter((k) => getStr(k) !== "__inf_loading__"),
    [keywords],
  );

  // ✅ FIX: Calculate a safe highlight index to prevent out-of-bounds or negative index issues
  const highlightIndex = useMemo(() => {
    if (currentChoose < 0) return -1;
    if (currentChoose >= safeKeywords.length) return safeKeywords.length - 1;
    return currentChoose;
  }, [currentChoose, safeKeywords.length]);

  const prevChooseRef = useRef(highlightIndex);

  useEffect(() => {
    // Only update the ref if we have a valid highlighted item
    if (highlightIndex >= 0 && safeKeywords.length > 0) {
      choosenKeyword.current = safeKeywords[highlightIndex];
    }

    // ✅ FIX: ONLY trigger a scroll if the selected index actually changed AND is valid
    if (prevChooseRef.current !== highlightIndex) {
      if (listRef.current && safeKeywords.length > 0 && highlightIndex >= 0) {
        requestAnimationFrame(() => {
          if (listRef.current) {
            listRef.current.scrollToIndex({
              index: highlightIndex,
              align: "center", // ✅ FIX: 'center' ensures the item is fully visible and not cut off at the edges
              behavior: "auto",
            });
          }
        });
      }
      prevChooseRef.current = highlightIndex;
    }
  }, [highlightIndex, safeKeywords]);

  useEffect(() => {
    if (
      isOpen &&
      listRef.current &&
      safeKeywords.length > 0 &&
      highlightIndex >= 0
    ) {
      requestAnimationFrame(() => {
        listRef.current?.scrollToIndex({
          index: highlightIndex,
          align: "center",
          behavior: "auto",
        });
      });
    }
  }, [isOpen]);

  if (keywords.length === 1 && getStr(keywords[0]) === "__inf_loading__") {
    return (
      <section className="w-full h-full flex items-center justify-center min-h-[100px]">
        <Loader loaderClassName={`h-[30px!important] w-[30px!important]`} />
      </section>
    );
  }

  if (safeKeywords.length === 0) {
    return (
      <section className="w-full h-full flex items-center justify-center min-h-[50px] p-4 text-text-primary opacity-60 font-semibold">
        No items here
      </section>
    );
  }

  const CustomScroller = React.forwardRef(({ style, ...props }, ref) => (
    <div {...props} ref={ref} style={{ ...style, paddingBottom: "140px" }} />
  ));

  return (
    <section
      data-ignore-popover
      id={id}
      className="w-full h-full overflow-x-auto animate-go-to "
      ref={menuRef}
    >
      <Virtuoso
        ref={listRef}
        initialTopMostItemIndex={highlightIndex < 0 ? 0 : highlightIndex}
        totalCount={safeKeywords.length}
        style={{ gap: "unset", marginBottom: "unset" }}
        endReached={(index) => onScrollEnd?.()}
        components={{
          Item: (props) => (
            <div className="flex flex-col my-2 px-2" {...props}></div>
          ),
        }}
        itemContent={(index) => {
          const item = safeKeywords[index];
          // Only primitive values/titles are safe to expose as data attributes.
          const optionValue =
            typeof item === "string" ? item : typeof item?.value === "string" || typeof item?.value === "number" ? String(item.value) : "";
          const optionLabel =
            typeof item === "string"
              ? item
              : typeof item?.title === "string" || typeof item?.title === "number"
                ? String(item.title)
                : optionValue;
          // Explicit ids come from the owning UI (e.g. page id), never from
          // React useId() or the visible label.
          const explicitOptionId =
            typeof mcpOptionId === "function" ? mcpOptionId(item) : "";
          return (
            <>
              <li
                key={index}
                data-ignore-popover
                role="menuitem"
                data-mcp-option=""
                data-mcp-control={explicitOptionId || undefined}
                data-mcp-value={optionValue}
                data-mcp-label={optionLabel}
                id={`list-item-${index}`}
                ref={(el) => (refs.current[index] = el)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(ev) =>
                  onItemClicked(ev, item, index, keywords.length)
                }
                className="flex items-center text-nowrap w-full overflow-x-auto transition-all cursor-pointer text-text-primary text-[16px] font-semibold"
              >
                <h1
                  className={`font-semibold w-full p-2 rounded-lg flex items-center justify-center gap-2 overflow-hidden text-ellipsis transition-all capitalize ${highlightIndex == index ? "bg-brand-primary" : "bg-surface-tertiary hover:bg-brand-primary"}`}
                >
                  {getIcon(item)}
                  <span className="truncate">{getTitle(item)}</span>
                </h1>
              </li>
              {index + 1 == safeKeywords.length && (
                <div
                  className={`${isFetchingNext ? "h-4" : "h-2"} w-full`}
                ></div>
              )}
              {isFetchingNext && index + 1 == safeKeywords.length && (
                <Loader height={30} width={30} />
              )}
              {isFetchingNext && index + 1 == safeKeywords.length && (
                <div className="h-4 w-full"></div>
              )}
            </>
          );
        }}
      />
    </section>
  );
};

// import { refType } from "@/helpers/jsDocs";
// import { Loader } from "@/components/Loader";
// import { VirtosuoVerticelWrapper } from "@/components/Protos/VirtosuoVerticelWrapper";
// import { FitTitle } from "@/components/Editor/Protos/FitTitle";
// import { HighlightContentEditable } from "@/components/Editor/Protos/HighlightContentEditable";
// import { useAutoAnimate } from "@formkit/auto-animate/react";
// import React, {
//   useEffect,
//   useLayoutEffect,
//   useRef,
//   useState,
//   useMemo,
// } from "react";
// import { Virtuoso } from "react-virtuoso";

// /**
//  *
//  * @param {{keywords: (string | {value: string, icon?: import('react').ReactNode, title?: string})[] ,  onScrollEnd?: () => void, className:string, placeholder:string ,isDynamic:boolean , innerStt:string ,onMenuScroll:(ev:UIEvent)=>void , onKeyDown : (ev:KeyboardEvent)=>void, onInput:(ev:InputEvent)=>void,  onInputClick:(ev:MouseEvent)=>void , dynamicInputClassName:string ,choosenKeyword:any, currentChoose:number, menuRef : {[current:string] :HTMLElement} , editorRef : {current : HTMLElement | null} , onItemClicked:(ev:MouseEvent , keyword: any ,i:number , keywordsLength:number)=>void}} param0
//  * @returns
//  */
// export const Menu = ({
//   keywords = [],
//   className = "",
//   choosenKeyword = "",
//   currentChoose = 0,
//   menuRef,
//   editorRef,
//   isOpen = false,
//   isDynamic = false,
//   isFetchingNext = false,
//   innerStt = "",
//   onInput = (ev) => {},
//   onKeyDown = (ev) => {},
//   onInputClick = (ev) => {},
//   onMenuScroll = (ev) => {},
//   onScrollEnd = () => {},
//   placeholder = "",
//   dynamicInputClassName = "",
//   onItemClicked,
//   i,
// }) => {
//   const getStr = (item) =>
//     typeof item === "string" ? item : item?.value || "";
//   const getIcon = (item) => (typeof item === "string" ? null : item?.icon);
//   const getTitle = (item) =>
//     typeof item === "string" ? item : item?.title || item?.value || "";

//   const refs = useRef([]);
//   const listRef = useRef();
//   const [animatRef] = useAutoAnimate();

//   const safeKeywords = useMemo(
//     () => keywords.filter((k) => getStr(k) !== "__inf_loading__"),
//     [keywords],
//   );
//   const prevChooseRef = useRef(currentChoose);

//   useEffect(() => {
//     // Always keep the ref updated with the latest keyword object/string
//     choosenKeyword.current = safeKeywords[currentChoose ?? 0];

//     // ✅ FIX: ONLY trigger a scroll if the selected index actually changed
//     if (prevChooseRef.current !== currentChoose) {
//       if (listRef.current && safeKeywords.length > 0) {
//         requestAnimationFrame(() => {
//           if (listRef.current) {
//             listRef.current.scrollToIndex({
//               index: currentChoose,
//               align: "auto", // 'auto' prevents jumping if item is already visible
//               behavior: "auto",
//             });
//           }
//         });
//       }
//       prevChooseRef.current = currentChoose;
//     }
//   }, [currentChoose, safeKeywords]);

//   // Optional: Scroll into view exactly once when the menu first opens
//   useEffect(() => {
//     if (isOpen && listRef.current && safeKeywords.length > 0) {
//       requestAnimationFrame(() => {
//         listRef.current?.scrollToIndex({
//           index: currentChoose,
//           align: "auto",
//           behavior: "auto",
//         });
//       });
//     }
//   }, [isOpen]);

//   if (keywords.length === 1 && getStr(keywords[0]) === "__inf_loading__") {
//     return (
//       <section className="w-full h-full flex items-center justify-center min-h-[100px]">
//         <Loader loaderClassName={`h-[30px!important] w-[30px!important]`} />
//       </section>
//     );
//   }

//   if (safeKeywords.length === 0) {
//     return (
//       <section className="w-full h-full flex items-center justify-center min-h-[50px] p-4 text-text-primary opacity-60 font-semibold">
//         No items here
//       </section>
//     );
//   }

//   const CustomScroller = React.forwardRef(({ style, ...props }, ref) => (
//     <div {...props} ref={ref} style={{ ...style, paddingBottom: "140px" }} />
//   ));

//   return (
//     <section data-ignore-popover className="w-full h-full overflow-x-auto  animate-go-to auto-animate" ref={menuRef}>
//       <Virtuoso
//         ref={listRef}
//         initialTopMostItemIndex={currentChoose < 0 ? 0 : currentChoose}
//         totalCount={safeKeywords.length}
//         // ✅ Pre-render items above and below viewport to prevent measurement jumps
//         // increaseViewportBy={{ top: 300, bottom: 1300 }}
//         style={{ gap: "unset", marginBottom: "unset" }}
//         // className="hideScrollBar"
//         endReached={(index) => {
//           onScrollEnd?.();
//         }}
//         components={{
//           Item: (props) => (
//             <div className="flex flex-col my-2 px-2" {...props}></div>
//           ),

//           // Footer: (props) => <div className="flex flex-col my-2 px-2 bg-red-700" {...props}></div>,
//           // List: (props) => <div className="pb-2" {...props}></div>,
//           // Scroller: CustomScroller
//         }}
//         itemContent={(index) => {
//           const item = safeKeywords[index];
//           return (
//             <>
//               <li
//                 key={index}
//                 data-ignore-popover
//                 id={`list-item-${index}`}
//                 ref={(el) => (refs.current[index] = el)}
//                 onMouseDown={(e)=>{
//                   e.preventDefault();
//                 }}
//                 onClick={(ev) => {
//                   console.log('item clicked');

//                   onItemClicked(ev, item, index, keywords.length);
//                 }}
//                 className={`flex items-center text-nowrap w-full overflow-x-auto transition-all cursor-pointer text-text-primary text-[16px] font-semibold`}
//               >
//                 <h1
//                   className={`
//                   font-semibold w-full p-2
//                   rounded-lg
//                   flex
//                   items-center
//                   justify-center
//                   gap-2
//                   overflow-hidden
//                   text-ellipsis
//                   transition-all
//                   capitalize
//                   ${
//                     currentChoose == index
//                       ? "bg-brand-primary "
//                       : "bg-surface-tertiary hover:bg-brand-primary"
//                   }`}
//                 >
//                   {getIcon(item)}
//                   <span className="truncate">{getTitle(item)}</span>
//                 </h1>
//               </li>
//               {index + 1 == safeKeywords.length && (
//                 <div
//                   className={`${isFetchingNext ? "h-4" : "h-2"} w-full`}
//                 ></div>
//               )}
//               {isFetchingNext && index + 1 == safeKeywords.length && (
//                 <Loader height={30} width={30} />
//               )}
//               {isFetchingNext && index + 1 == safeKeywords.length && (
//                 <div className="h-4 w-full"></div>
//               )}
//             </>
//           );
//         }}
//       />
//     </section>
//   );
// };
