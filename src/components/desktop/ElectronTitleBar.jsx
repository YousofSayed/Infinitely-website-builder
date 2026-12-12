// components/ElectronTitleBar.jsx

import React from "react";
import Logo from "@/assets/images/logo.svg";
import { Icons } from "@/components/Icons/Icons";
import { electronApi } from "@/utils/electronApi";

export default function  ElectronTitleBar() {
  const minimize = () => electronApi?.minimize();
  
  const maximize = () => electronApi?.maximize();
  
  const close = () => electronApi?.close();

  const reload = () => electronApi?.reloadApp();

  return (
    <div className="animate-go-to will-change-transform isolate fixed left-0 top-0 flex h-[40px!important] border-b-[1px] border-b-slate-600 w-full select-none bg-slate-900 text-white shrink-0 z-[100000000]">
      {/* App / title area */}
      <div
        className="
          flex h-full flex-1 items-center gap-2
          px-2
          [-webkit-app-region:drag]
        "
      >
        <img
          src={Logo}
          alt=""
          className="h-7 w-7 object-contain"
          draggable={false}
        />

        <span className="truncate text-base font-medium text-white ">
          Infinitely Studio
        </span>
      </div>

      {/* Window controls */}
      <div className="flex h-full [-webkit-app-region:no-drag]">
        <button
          type="button"
          onClick={reload}
          className="
            flex h-full w-11 items-center justify-center
            text-zinc-300
            transition-colors
            hover:bg-white/10
          "
        >
          <i>
            <Icons.refresh strokeColor={'#d4d4d8'} height={15} width={15} strokWidth={2}/>
          </i>
        </button>

        <button
          type="button"
          onClick={minimize}
          className="
            flex h-full w-11 items-center justify-center
            text-zinc-300
            transition-colors
            hover:bg-white/10
          "
        >
          <span className="text-base">─</span>
        </button>

        <button
          type="button"
          onClick={maximize}
          className="
            flex h-full w-11 items-center justify-center
            text-zinc-300
            transition-colors
            hover:bg-white/10
          "
        >
          <span className="text-xl">□</span>
        </button>

        <button
          type="button"
          onClick={close}
          className="
            flex h-full w-11 items-center justify-center
            text-zinc-300
            transition-colors
            hover:bg-red-600
            hover:text-white
          "
        >
          <span className="text-xl leading-none">×</span>
        </button>
      </div>
    </div>
  );
}