import { detectDir } from "@/helpers/functions";
import { refType } from "@/helpers/jsDocs";
import React, { useEffect, useRef, useState } from "react";

// million-ignore
/**
 * A small button component with customizable styles and click behavior.
 * @typedef {Object} Props - Component props
 * @property {string} className - Custom CSS class for the button.
 * @property {Function} onClick - Callback function for button click.
 * @property {boolean} showTooltip - Show popover on button click.
 * @property {string} tooltipTitle
 * @property {ReactNode} children - Child components to render inside the button.
 * @param {React.InputHTMLAttributes<HTMLInputElement> & Props} props
 */
export const Input = ({
  // type = "text",
  // autoFocus = false,
  className = "",
  placeholder = "",
  value = "",
  onInput = (_) => {},
  onChange = (_) => {},
  onKeyUp = (ev) => {},
  onKeyDown = (ev) => {},
  ...props
}) => {
  const [val, setVal] = useState(value);
  const inpRef = useRef(refType);

  // Secret fields are never exposed to the generic DOM control bridge.
  const isSecretField =
    String(props.type || "").toLowerCase() === "password" ||
    props["data-mcp-sensitive"] !== undefined;
  const forwardedProps = isSecretField
    ? Object.fromEntries(
        Object.entries(props).filter(([key]) => key !== "data-mcp-value"),
      )
    : props;

  useEffect(() => {
    setVal(value != undefined ? value : "");
  }, [value]);

  

  return (
    <input
      {...forwardedProps}
      {...(isSecretField ? { "data-mcp-sensitive": "" } : {})}
      // autoFocus={autoFocus}
      // type={type}
      style={{direction:detectDir(value)}}
      spellCheck={false}
      ref={inpRef}
      value={val}
      placeholder={placeholder}
      className={`p-2 outline-none text-white border-2 border-transparent focus:border-blue-600  rounded-lg  ${
        className ? className : "bg-surface-main"
      }`}
      onInput={(ev) => {
        setVal(ev.target.value);
        onInput(ev);
      }}
      onChange={(ev) => {
        setVal(ev.target.value);
        onChange(ev);
      }}
      onKeyUp={onKeyUp}
      onKeyDown={(ev) => {
        const isSave =
          (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() == "s";
        if (isSave) ev.preventDefault();
        onKeyDown(ev);
      }}
    />
  );
};
