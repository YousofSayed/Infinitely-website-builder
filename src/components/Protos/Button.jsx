import { addClickClass } from "@/helpers/cocktail";
import React from "react";

// million-ignore

const MCP_LABEL_LIMIT = 80;

const mcpText = (value) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

const mcpChildrenText = (node) => {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(mcpChildrenText).join(" ");
  if (React.isValidElement(node)) return mcpChildrenText(node.props?.children);
  return "";
};

const mcpDefaultLabel = (props, children) => {
  if (props["data-mcp-label"] !== undefined) return undefined;
  const source =
    mcpText(props["aria-label"]) ||
    mcpText(props.title) ||
    mcpChildrenText(children);
  return (
    String(source).replace(/\s+/g, " ").trim().slice(0, MCP_LABEL_LIMIT) ||
    undefined
  );
};

/**
 * Reusable blue button with click animation.
 *
 * @param {React.ButtonHTMLAttributes<HTMLButtonElement> & {
 *   refForward?: React.Ref<HTMLButtonElement>,
 *   keepPadding?: boolean
 * }} props
 */
export const Button = ({
  children,
  refForward,
  keepPadding = true,
  className = "py-2 h-full px-4 font-bold",
  ...props
}) => {
  const defaultMcpLabel = mcpDefaultLabel(props, children);

  return (
    <button
      ref={refForward || null}
      className={`bg-brand-primary rounded-lg flex gap-2 items-center ${
        className && keepPadding
          ? `${className} px-4 py-2`
          : className || ""
      } text-nowrap text-white text-[14px]`}
      {...props}
      {...(defaultMcpLabel ? { "data-mcp-label": defaultMcpLabel } : {})}
      onClick={(ev) => {
        addClickClass(ev.currentTarget, "click");
        props.onClick?.(ev);
      }}
    >
      {children}
    </button>
  );
};
