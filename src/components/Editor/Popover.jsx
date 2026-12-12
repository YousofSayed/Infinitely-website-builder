import { currentRefType } from "@/helpers/jsDocs";
import { Icons } from "@/components/Icons/Icons";
import Portal from "@/components/Editor/Portal";
import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { getParentNode } from "@/helpers/functions";

function getScrollParent(element) {
  let parent = element?.parentElement;

  while (parent) {
    const style = getComputedStyle(parent);

    const canScrollY =
      /(auto|scroll|overlay)/.test(style.overflowY) &&
      parent.scrollHeight > parent.clientHeight;

    const canScrollX =
      /(auto|scroll|overlay)/.test(style.overflowX) &&
      parent.scrollWidth > parent.clientWidth;

    if (canScrollY || canScrollX) return parent;

    parent = parent.parentElement;
  }

  return document.scrollingElement || document.documentElement;
}

export const Popover = ({
  targetRef = currentRefType,
  isCode = false,
  zIndex = 50,
  width = 0,
  height = 0,
  isOpen = false,
  setIsOpen = () => {},
  children,
  className = "",
  codeEditorActionBtns = [],
  isDisabled = false,
}) => {
  const contentRef = useRef(null);

  const panelWidth = width || 400;
  const panelHeight = height || 300;

  const [pos, setPos] = useState({
    x: 0,
    y: 0,
  });

  const [size, setSize] = useState({
    width: panelWidth,
    height: panelHeight,
  });

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setSize({
      width: panelWidth,
      height: panelHeight,
    });
  }, [panelWidth, panelHeight]);

  const calcWhereAmI = useCallback(() => {
    const target = targetRef?.current;

    if (!target) {
      return { x: 0, y: 0 };
    }

    const rect = target.getBoundingClientRect();

    const spaceBelow = window.innerHeight - rect.bottom;

    const placeBelow = spaceBelow >= size.height + 20;

    let x = rect.left;

    let y = placeBelow
      ? rect.bottom + 3
      : rect.top - size.height - 3;

    x = Math.max(
      8,
      Math.min(window.innerWidth - size.width - 8, x),
    );

    y = Math.max(
      8,
      Math.min(window.innerHeight - size.height - 8, y),
    );

    return { x, y };
  }, [targetRef, size.width, size.height]);

  useLayoutEffect(() => {
    if (!isOpen || isFullscreen) return;

    let alive = true;
    let rafId = null;
    let lastX = null;
    let lastY = null;

    const tick = () => {
      if (!alive) return;

      const next = calcWhereAmI();

      if (next.x !== lastX || next.y !== lastY) {
        lastX = next.x;
        lastY = next.y;

        setPos(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      alive = false;

      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [isOpen, isFullscreen, calcWhereAmI]);

  const syncMonacoOverflowContainer = useCallback(() => {
    const overflowContainer = window.__monacoOverflowContainer;
    const fullscreenElement = document.fullscreenElement;

    const isOwnFullscreen =
      fullscreenElement === contentRef.current;

    setIsFullscreen(isOwnFullscreen);

    if (!overflowContainer) return;

    // ✅ FIX: Only move the overflow container if we're NOT in the middle of
    // a Monaco operation (suggestion menu open, etc.). Check if focus is
    // inside a Monaco editor or if the suggest widget is visible.
    const isMonacoActive = () => {
      const activeEl = document.activeElement;
      if (activeEl && activeEl.closest?.(".monaco-editor")) return true;
      
      // Check if suggest widget is visible
      const suggestWidget = document.querySelector(".monaco-editor .suggest-widget.visible");
      if (suggestWidget) return true;
      
      return false;
    };

    if (isOwnFullscreen) {
      if (overflowContainer.parentElement !== fullscreenElement) {
        // Only move if Monaco isn't active
        if (!isMonacoActive()) {
          fullscreenElement.appendChild(overflowContainer);
        }
      }
    } else {
      if (overflowContainer.parentElement !== document.body) {
        // Only move if Monaco isn't active
        if (!isMonacoActive()) {
          document.body.appendChild(overflowContainer);
        }
      }
    }
  }, []);

  useEffect(() => {
    document.addEventListener(
      "fullscreenchange",
      syncMonacoOverflowContainer,
    );

    syncMonacoOverflowContainer();

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        syncMonacoOverflowContainer,
      );

      const overflowContainer = window.__monacoOverflowContainer;

      if (
        overflowContainer &&
        overflowContainer.parentElement !== document.body
      ) {
        document.body.appendChild(overflowContainer);
      }
    };
  }, [syncMonacoOverflowContainer]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    const handleClickOutside = (e) => {
      const target = e.target;

      const parentNode = getParentNode(
        (el) => el.hasAttribute("data-ignore-popover"),
        target,
      );

      if (parentNode) return;

      const overflowContainer = window.__monacoOverflowContainer;

      const eventPath = e.composedPath?.() || [];

      if (
        overflowContainer &&
        (
          overflowContainer.contains(target) ||
          eventPath.includes(overflowContainer)
        )
      ) {
        return;
      }

      const isMonacoOverlay = eventPath.some((node) => {
        if (!(node instanceof Element)) return false;

        return node.matches(
          [
            ".monaco-menu",
            ".monaco-menu-container",
            ".context-view",
            ".monaco-hover",
            ".monaco-editor-hover",
            ".monaco-list-row",
          ].join(","),
        );
      });

      if (isMonacoOverlay) return;

      if (
        contentRef.current &&
        !contentRef.current.contains(target) &&
        !targetRef?.current?.contains?.(target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener(
      "click",
      handleClickOutside,
      true,
    );

    document.addEventListener(
      "keydown",
      handleKeyDown,
      true,
    );

    return () => {
      document.removeEventListener(
        "click",
        handleClickOutside,
        true,
      );

      document.removeEventListener(
        "keydown",
        handleKeyDown,
        true,
      );
    };
  }, [isOpen, setIsOpen]);

  useLayoutEffect(() => {
    const target = targetRef?.current;

    if (!isOpen || !target) return;

    const scrollParent = getScrollParent(target);

    const updatePosition = () => {
      if (document.fullscreenElement === contentRef.current) return;

      setPos(calcWhereAmI());
    };

    scrollParent?.addEventListener("scroll", updatePosition, {
      passive: true,
    });

    window.addEventListener("resize", updatePosition);

    const interactionObserver = new IntersectionObserver(
      (entries) => {
        // ✅ FIX: Don't close if Monaco is active (user is typing, suggestion menu is open, etc.)
        // This was causing the editor to "disappear" when Ctrl+Space was pressed
        if (!entries[0]?.isIntersecting) {
          const activeEl = document.activeElement;
          const isMonacoActive = activeEl && activeEl.closest?.(".monaco-editor");
          const suggestWidgetVisible = document.querySelector(".monaco-editor .suggest-widget.visible");
          
          if (!isMonacoActive && !suggestWidgetVisible) {
            setIsOpen(false);
          }
          return;
        }

        updatePosition();
      },
    );

    interactionObserver.observe(target);

    return () => {
      scrollParent?.removeEventListener(
        "scroll",
        updatePosition,
      );

      window.removeEventListener("resize", updatePosition);

      interactionObserver.disconnect();
    };
  }, [isOpen, targetRef, calcWhereAmI, setIsOpen]);

  if (!isOpen) return null;

  return (
    <Portal>
      <div
        ref={contentRef}
        style={{
          position: "fixed",

          ...(isFullscreen
            ? {
                inset: 0,
                width: "100vw",
                height: "100vh",
                transform: "none",
              }
            : {
                left: 0,
                top: 0,
                width: size.width,
                height: size.height,
                transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
              }),

          zIndex,
          pointerEvents: "auto",
        }}
        className={`
          ${isDisabled ? "disable-when-load" : ""}
          bg-surface-secondary
          border border-border-default
          shadow-md shadow-slate-950
          rounded-lg
          ${isFullscreen ? "rounded-none" : ""}
          ${className}
        `}
      >
        {isCode && (
          <div
            className={`
              ${isDisabled ? "disable-when-load" : ""}
              z-20 absolute left-[-30px] top-0
              bg-surface-tertiary
              rounded-tl-md rounded-bl-md
              overflow-hidden
              flex flex-col justify-center
            `}
          >
            <button
              data-ignore-popover
              className="
                w-[30px] h-[30px]
                flex justify-center items-center
                hover:bg-surface-secondary
                transition-colors
              "
              onClick={() => {
                if (!document.fullscreenElement) {
                  contentRef.current?.requestFullscreen?.();
                } else {
                  document.exitFullscreen?.();
                }
              }}
              title={
                isFullscreen
                  ? "Exit fullscreen"
                  : "Fullscreen"
              }
            >
              <i className="pointer-events-none">
                <Icons.fullscreen fill="white" width={15} />
              </i>
            </button>

            {codeEditorActionBtns.map((btn, i) => (
              <button
                key={i}
                {...btn.buttonProps}
                data-ignore-popover
                className="
                  w-[30px] h-[30px]
                  flex justify-center items-center
                  hover:bg-surface-secondary
                  transition-colors cursor-pointer
                "
              >
                <i className="pointer-events-none">
                  <btn.icon />
                </i>
              </button>
            ))}

            <button
              data-ignore-popover
              className="
                w-[30px] h-[30px]
                flex justify-center items-center
                hover:bg-surface-secondary
                transition-colors
                text-slate-400 hover:text-white
              "
              onClick={() => {
                if (document.fullscreenElement === contentRef.current) {
                  document.exitFullscreen?.();
                }

                setIsOpen(false);
              }}
            >
              <svg
                className="pointer-events-none"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-hidden w-full h-full">
          {children}
        </div>
      </div>
    </Portal>
  );
};