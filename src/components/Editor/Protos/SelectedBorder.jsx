import { ShowIf } from "@/components/ShowIf";
import { cmpRulesState } from "@/helpers/atoms";
import { addClickClass } from "@/helpers/cocktail";
import { useUpdateInputValue } from "@/hooks/useUpdateInputValue";
import React, { useEffect, useState } from "react";
import { useRecoilState } from "recoil";

export const SelectedBorder = ({
  borderName,
  borderDir,
  option,
  setOption,
  cssProps = "",
}) => {
  const [notify, setNotify] = useState(false);
  const [cssProp] = useState( cssProps?.[borderDir]);
  // const [cmpRules] = useRecoilState(cmpRulesState);

  useUpdateInputValue({
    cssProp,
    debs: [ cssProp  ],
    setVal: (value) => {
      console.log('value : ' , value);
      
    },

    onEffect(cssProp, value) {
      console.log('rrrrrrule gog: 0 from' , cssProp , value);
      
      if (  cssProp?.includes?.(borderDir)) {
        // alert(`${borderName} ${borderDir} ${value}`);
        setNotify(value ? cssProp : "");
      }else{
        setNotify('');
      }
    },
  });

  // const handleCssProps = () => {
  //   switch (option) {
  //     case "top":
  //       setCssProps("border-top-style");
  //       break;
  //     case "right":
  //       setCssProps("border-right-style");
  //       break;
  //     case "bottom":
  //       setCssProps("border-bottom-style");
  //       break;
  //     case "left":
  //       setCssProps("border-left-style");
  //       break;
  //     case "all":
  //       setCssProps("border-style");
  //       break;
  //     default:
  //       break;
  //   }

  //   console.log(option);

  //   // if(option == 'top')setCssProps("border-top-style");
  //   // else if(option == 'right')setCssProps("border-right-style");
  //   // else if(option == 'bottom')setCssProps("border-bottom-style");
  //   // else if(option == 'left')setCssProps("border-left-style");
  //   // else if(option == 'all')setCssProps("border-style");

  // };

  // useEffect(() => {
  //   handleCssProps();
  // } , [option]);
  return (
    <button
      onClick={(ev) => {
        addClickClass(ev.currentTarget, "click");
        setOption(option == borderDir ? "" : borderDir);
      }}
      className={`
        group  relative rounded-lg cursor-pointer p-2 flex justify-center items-center 
        ${option === borderDir ? "bg-brand-primary" : "bg-surface-secondary"} hover:bg-brand-primary transition-all

        `}
    >
      <div
        className={`w-[20px] h-[20px] ${borderName} ${
          option != borderDir ? "border-slate-500" : "border-white"
        } group-hover:border-white transition-all`}
      ></div>

      <ShowIf
        condition={notify && notify.includes(borderDir) && option != borderDir}
      >
        <div className="absolute top-0 right-0 w-[10px] h-[10px] bg-blue-600 rounded-full"></div>
      </ShowIf>
    </button>
  );
};
