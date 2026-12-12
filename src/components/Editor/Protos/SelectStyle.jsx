import { useSetClassForCurrentEl } from "@/hooks/useSetclassForCurrentEl";
import { useUpdateInputValue } from "@/hooks/useUpdateInputValue";
import { Select } from "@/components/Editor/Protos/Select";
import React, { useCallback, useState } from "react";

/**
 *
 * @param {{cssProp:string , wrap :boolean, splitHyphen : boolean , valueWrapper:string , valueReplacer:string , placeholder:string , label:string , keywords:string[] , setKeyword:(keyword : string)=>void , debs:any[]}} param0
 * @returns
 */
export const SelectStyle = ({
  cssProp,
  mcpControlId,
  wrap = false,
  splitHyphen = false,
  label,
  keywords,
  placeholder = "",
  setKeyword = (_) => {},
  debs = [],
  valueWrapper = "",
  valueReplacer = "",
}) => {
  const setClass = useSetClassForCurrentEl();
  const [val, setVal] = useState("");

  useUpdateInputValue({
    setVal: (val = "") => {
      setVal(valueReplacer ? val.replaceAll(valueReplacer, "") : val);
    },
    cssProp,
    debs,
  });

  const hidValueUpdate = useCallback(
    (value) => {
      // alert( valueWrapper && !value?.startsWith?.('var(') ? `${valueWrapper}${value}${valueWrapper}` : value)
      setVal(value);
      // setKeyword(ev.target.value);
      // filterKeywords(ev);
      setClass({
        cssProp,
        value: valueWrapper && !value?.startsWith?.('var(') ? `${valueWrapper}${value}${valueWrapper}` : value,
      });
    },
    [setClass, cssProp, valueWrapper],
  );

  const onInput = (value) => {
    // setVal(value);
    // // setKeyword(ev.target.value);
    // // filterKeywords(ev);
    // setClass({
    //   cssProp,
    //   value : valueWrapper ? `${valueWrapper}${value}${valueWrapper}` : value,
    // });
    hidValueUpdate(value);
  };

  const onItemClicked = (item) => {
    // setVal(item);
    // console.log(item);

    // setClass({
    //   cssProp,
    //   value: item,
    // });

    hidValueUpdate(item);
  };

  const onEnterPress = (keyword) => {
    // setVal(keyword);

    // setClass({
    //   cssProp,
    //   value: keyword,
    // });

    hidValueUpdate(keyword);
  };

  return (
    <section>
      <Select
        data-mcp-control={mcpControlId}
        label={label}
        splitHyphen={splitHyphen}
        placeholder={placeholder}
        className=" bg-surface-tertiary"
        keywords={keywords}
        wrap={wrap}
        setKeyword={setKeyword}
        onInput={onInput}
        onItemClicked={onItemClicked}
        onEnterPress={onEnterPress}
        value={val}
        // setVal={setVal}
      />
    </section>
  );
};

// console.log(`fileds-dsad_99.lol.tft`.split(/\.\w+/ig));
