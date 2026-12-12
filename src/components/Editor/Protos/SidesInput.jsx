import { currentElState } from "@/helpers/atoms";
import { onFocus, onInput, onKeyDown, onKeyUp } from "@/helpers/propertyInputHandlers";
import { useUpdateInputValue } from "@/hooks/useUpdateInputValue";
import React, { useState } from "react";
import { useRecoilValue } from "recoil";

export const SidesInput = ({
  value,
  placeholder,
  mcpControlId,
  cssProp,
  isCurrentELChange,
  specificDir,
  handleVals,
  handleClass
}) => {
  const currentElObj = useRecoilValue(currentElState);
//   const [val , setVal] = useState(value);

  // useUpdateInputValue({
  //   cssProp,
  //   setVal:(val)=>{
  //     handleVals(val , specificDir)
      
  //   }
  // });

  return (
    <input
      data-mcp-control={mcpControlId}
      value={value}
      placeholder={placeholder}
      onInput={(ev) => {
        onInput({
          cssProp,
          ev,
          setClass: handleClass,
          setVal: (val) => {
            
            handleVals(val , specificDir);
          },
          isCurrentELChange,
          currentElObj,
        });
      }}
      onKeyUp={(ev) => {
        onKeyUp({ ev, isCurrentELChange });
      }}
      onKeyDown={(ev) => {
        onKeyDown({
          ev,
          isCurrentELChange,
          cssProp: cssProp,
          setClass: handleClass,
          setVal: (val) => {
            handleVals(val, specificDir);
          },
        });
      }}

      type="text"
      className="p-2 text-center bg-surface-secondary rounded-lg w-[35%] text-text-primary outline-none font-semibold"
    />
  );
};
