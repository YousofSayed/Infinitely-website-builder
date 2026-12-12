import { cssFonts } from "@/constants/cssProps";
import { getProjectData } from "@/helpers/functions";
import { SelectStyle } from "@/components/Editor/Protos/SelectStyle";
import React, { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

export const FontFamily = () => {
  const [customFonts, setCustomFonts] = useState([]);

  // useEffect(() => {
  //   (async () => {
  //     const projectData = await getProjectData();
  //     const fontKeys = Object.keys(projectData.fonts);
  //     setCustomFonts(fontKeys);
  //   })();
  // }, []);

  useLiveQuery(async () => {
    const projectData = await getProjectData();
    const fontKeys = Object.keys(projectData.fonts);
    setCustomFonts(fontKeys);
  });

  const keywords = useMemo(() => {
    return cssFonts
      .concat(customFonts)
      // .map((font) => font.split(/\.\w+/gi).join("").trim());
  }, [customFonts]);

  return <SelectStyle className="bg-c" label="Font"  cssProp="font-family" keywords={keywords} valueWrapper={`"`} valueReplacer={`"`} />;
};
