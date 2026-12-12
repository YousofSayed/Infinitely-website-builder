import { useUpdateInputValue } from "@/hooks/useUpdateInputValue";
import { P } from "@/components/Protos/P";
import { ScrollableToolbar } from "@/components/Protos/ScrollableToolbar";
import { Color } from "@/components/Editor/Protos/Color";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import { SelectedBorder } from "@/components/Editor/Protos/SelectedBorder";
import React, { useEffect, useRef, useState } from "react";
import { generateCssPropDirection } from "@/helpers/functions";

export const BorderColor = () => {
  const [option, setOption] = useState("all");
  const [cssProps, setCssProps] = useState("");
  const [colorState, setColorState] = useState("");
  const cssPropsDirs = useRef(generateCssPropDirection('border' , 'color'));

  // const handleCssProps = () => {
  //   switch (option) {
  //     case "top":
  //       setCssProps("border-top-color");
  //       break;
  //     case "right":
  //       setCssProps("border-right-color");
  //       break;
  //     case "bottom":
  //       setCssProps("border-bottom-color");
  //       break;
  //     case "left":
  //       setCssProps("border-left-color");
  //       break;
  //     case "all":
  //       setCssProps("border-color");
  //       break;
  //     default:
  //       break;
  //   }
  // };

  useEffect(() => {
    // handleCssProps();
    // console.log('dir is : ' ,generateCssPropDirection('border' , 'color')[option] );
    
    setCssProps(cssPropsDirs.current[option]);
  }, [option]);

  

  return (
    <section className="flex flex-col gap-3  justify-between ">

      <FitTitle className="capitalize">border color</FitTitle>

      <ScrollableToolbar
        className="flex justify-between gap-1 bg-surface-tertiary p-2 rounded-lg"
        space="3"
      >
        <SelectedBorder
          borderName={"border-t-2"}
          borderDir="top"
          option={option}
          setOption={setOption}
          cssProps={cssPropsDirs.current}
        />
        <SelectedBorder
          borderName={"border-r-2"}
          borderDir="right"
          option={option}
          setOption={setOption}
          cssProps={cssPropsDirs.current}
        />
        <SelectedBorder
          borderName={"border-b-2"}
          borderDir="bottom"
          option={option}
          setOption={setOption}
          cssProps={cssPropsDirs.current}
        />
        <SelectedBorder
          borderName={"border-l-2"}
          borderDir="left"
          option={option}
          setOption={setOption}
          cssProps={cssPropsDirs.current}
        />
        <SelectedBorder
          borderName={"border-2"}
          borderDir="all"
          option={option}
          setOption={setOption}
          cssProps={cssPropsDirs.current}
        />
      </ScrollableToolbar>

      <div className="flex gap-2">
        <Color cssProp={cssProps} colorState={colorState} debs={[option , cssProps]} />
      </div>
    </section>
  );
};
