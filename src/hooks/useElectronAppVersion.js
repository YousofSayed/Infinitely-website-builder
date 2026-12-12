import { electronApi } from "@/utils/electronApi";
import React, { useEffect, useState } from "react";

export const useElectronAppVersion = () => {
  const [version, setVersion] = useState('');

  if (!electronApi) {
    return null;
  }

  useEffect(() => {
    console.log(electronApi.version);
    (async () => {
      setVersion(await electronApi.version());
    })();
  }, [electronApi.version]);

  return version;
};
