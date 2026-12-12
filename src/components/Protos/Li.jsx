import { removeAllActivesState } from "@/helpers/atoms";
import { addClickClass, uniqueID } from "@/helpers/cocktail";
import { refType } from "@/helpers/jsDocs";
import { useUlContext } from "@/components/Protos/UlProvider";
import { uniqueId } from "lodash";
import React, { memo, useEffect, useRef, useState } from "react";
import { Link, useParams, useResolvedPath } from "react-router-dom";
import { Tooltip } from "react-tooltip";
import { useRecoilValue, useSetRecoilState } from "recoil";
import Portal from "@/components/Editor/Portal";

//million-ignore
const mcpPropsFrom = (props) =>
  Object.fromEntries(
    Object.entries(props).filter(([key]) => key.startsWith("data-mcp-")),
  );

export const Li = ({
  children,
  className = "",
  as: WrapperTag = "button",
  hover = true,
  to = "",
  title = "",
  onClick = () => {},
  justHover = false,
  isObjectParamsIcon = false,
  fillObjIcon = true,
  fillObjectIconOnHover = false,
  fillObjIconStroke = false,
  fillIcon = false,
  fillStrokeIcon = false,
  refForward,
  linkClassName = "",
  target,
  notify,
  notifyBg = "bg-brand-primary",
  mode,
  id ,
  disabled = false,
  enableSelecting = false,
  icon = (strokeColor, strokeWidth) => {},
  ...props
}) => {
  const mcpProps = mcpPropsFrom(props);
  // Links and buttons already expose their own interactive semantics.
  const isNativeControl = Boolean(to) || WrapperTag === "button" || WrapperTag === "a";
  const path = useResolvedPath();
  const setRemoveActives = useSetRecoilState(removeAllActivesState);
  const allActives = useRecoilValue(removeAllActivesState);
  const [myName, setMyName] = useState("");
  const [isClicked, setIsClicked] = useState();
  const buttonRef = useRef(refType);
  const uuid = useRef(uniqueID());
  const [showTooltip, setShowTooltip] = useState(false);
  const { selectedId, setSelectedId } = useUlContext();
  const [selected, setSelected] = useState(null);

  const select = () => {
    console.log("wow");
    if (!enableSelecting) return;
    if(!selectedId && !setSelectedId)return
    if (mode == "group") {
      setSelectedId(selected ? null : id);
    } else {
      setSelected(!selected);
    }
  };

  useEffect(() => {
    if (!enableSelecting) return;
    
    if (mode === "group") {
      console.log('selecting enabled' , selectedId === id);
      setSelected(selectedId === id);
    }
  }, [selectedId]);


  return (
    <li
      onMouseOver={() => {
        setShowTooltip(true);
      }}
      onMouseOut={() => {
        setShowTooltip(false);
      }}
      tooltib-id={uuid.current}
      style={{
        backgroundColor:selected ? 'var(--main-bg)' : ''
      }}
      className={`group relative li-btn aspect-square w-9   rounded-lg cursor-pointer! **:cursor-pointer! flex items-center justify-center transition-all ${
        to && path.pathname?.match(to)?.filter((link) => link)?.length
          ? "bg-brand-primary"
          : ""
      }  ${className}  ${
        hover ? "hover:bg-brand-primary" : ""
      }`}
    >
      {to ? (
        <Link
          to={to}
          // title={title}
          aria-label={title}
          {...mcpProps}
          ref={refForward}
          target={target}
          className={`w-full h-full   
          ${linkClassName ? linkClassName : "flex justify-center items-center"}

          ${fillObjectIconOnHover && "[&:hover_path]:fill-[white!important]"}

          ${fillStrokeIcon && "[&:hover_path]:stroke-white"}
          
          ${
            fillObjectIconOnHover &&
            selected &&
            "[&_path]:fill-[white!important]"
          }

          ${fillStrokeIcon && selected && "[&_path]:stroke-white"}

          `}
          onClick={(ev) => {
            // ev.preventDefault();
            // ev.stopPropagation();
            // select();
            addClickClass(ev.currentTarget, "click");
            onClick(ev);
          }}
        >
          {isObjectParamsIcon
            ? icon?.({
                fill: path.pathname.includes(to)
                  ? "white"
                  : fillObjIcon
                  ? "white"
                  : undefined,
                strokeColor: fillObjIconStroke
                  ? isClicked && allActives == title
                    ? "white"
                    : undefined
                  : undefined,
              })
            : icon?.(
                path.pathname.includes(to) ? "white" : undefined,
                undefined,
                isClicked && allActives == title ? "white" : undefined
              )}
          {children}
        </Link>
      ) : (
        <WrapperTag
          disabled={WrapperTag === "button" ? disabled : undefined}
          ref={refForward}
          aria-label={title}
          {...mcpProps}
          role={isNativeControl ? undefined : "menuitem"}
          // title={title}
          className={`w-full h-full  flex justify-center items-center 
          
          ${fillIcon && "[&:hover_path]:fill-white"}
          
          ${fillStrokeIcon && "[&:hover_path]:stroke-white"}
          
          ${fillIcon && selected && "[&_path]:fill-white"}

          ${
            fillObjectIconOnHover &&
            selected &&
            "[&_path]:fill-[white!important] [&_svg]:fill-[white!important]"
          }

          ${fillStrokeIcon && selected && "[&_path]:stroke-white"}

          `}
          onClick={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            select();
            addClickClass(ev.currentTarget, "click");
            onClick(ev);

          }}
        >
          {isObjectParamsIcon
            ? icon?.({
                fill: fillObjIcon
                  ? isClicked && allActives == title
                    ? "white"
                    : undefined
                  : undefined,
                strokeColor: fillObjIconStroke
                  ? isClicked && allActives == title
                    ? "white"
                    : undefined
                  : undefined,
              })
            : icon?.(
                fillStrokeIcon ? "white" : undefined,
                undefined,
                isClicked && allActives == title ? "white" : undefined
              )}
          {children}
        </WrapperTag>
      )}

      {notify && (
        <div
          className={`absolute w-[10px] pointer-events-none h-[10px] ${notifyBg} rounded-full right-0 top-0`}
        ></div>
      )}
      {showTooltip && title && (
       <Portal>
         <Tooltip
          anchorSelect={`[tooltib-id="${uuid.current}"]`}
          place="bottom-start"
          positionStrategy="fixed"
          className="z-[99999] capitalize font-semibold"
        >
          {title}
        </Tooltip>
       </Portal>
      )}
    </li>
  );
};
