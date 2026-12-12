import { AttachmentChips } from "@/components/AI/AttachmentPreview";
import { detectDir } from "@/helpers/functions";
import React, {
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";






const MAX_HEIGHT = 160;
// Matches the h-10 (40px) attach/send buttons beside the textarea, so the
// single-line composer row is perfectly aligned; taller content grows above it.
const MIN_HEIGHT = 40;
const MAX_FILES = 8;

export const Svg = ({ d, size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);

export const ICON = {
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  stop: "M6 6h12v12H6z",
  clip: "M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48",
  back: "M15 18l-6-6 6-6",
  trash: "M3 6h18M8 6V4h8v2m-9 0l1 14h8l1-14",
  pin: "M12 17v5M9 3h6l-1 7 3 3H7l3-3-1-7z",
  plus: "M12 5v14M5 12h14",
};

const BUTTON =
  "h-10 w-10 shrink-0 flex items-center justify-center rounded-lg transition-colors";



export const Composer = memo(function Composer({ running, onSend, onStop }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const areaRef = useRef(null);
  const fileRef = useRef(null);

  // Auto-height, rebuilt to be stable:
  //  - The old effect measured scrollHeight after "height:auto" and only on
  //    text changes. While the panel is hidden (another editor view is open)
  //    scrollHeight reads 0, so the textarea collapsed to ~0px and stayed
  //    broken when the panel came back - the "sometimes 5px" height.
  //  - Now: skip measuring while hidden, measure from a 0px baseline (never
  //    "auto", which fights max-height), and a ResizeObserver re-measures the
  //    moment the textarea becomes visible again or its box changes.
  useLayoutEffect(() => {
    const element = areaRef.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      // A hidden element reports scrollHeight 0 - measuring would collapse it.
      if (element.getClientRects().length === 0) return;
      element.style.height = "0px";
      element.style.height = `${Math.min(
        Math.max(element.scrollHeight, MIN_HEIGHT),
        MAX_HEIGHT,
      )}px`;
    };
    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [text]);

  const submit = useCallback(() => {
    // Files without text are allowed: the model is asked to look at them.
    const value = text.trim() || (files.length ? "Please look at the attached file(s)." : "");
    if (!value || running) return;
    const sentFiles = files;
    setText("");
    setFiles([]);
    onSend(value, sentFiles, () => {
      setText(value);
      setFiles(sentFiles);
    });
  }, [text, files, running, onSend]);

  const addFiles = (list) => {
    const picked = Array.from(list || []);
    if (picked.length) setFiles((current) => [...current, ...picked].slice(0, MAX_FILES));
  };

  return (
    <footer className="flex flex-col gap-1 p-1 bg-surface-tertiary rounded-lg">
      <AttachmentChips
        files={files}
        onRemove={(index) => setFiles((current) => current.filter((_, i) => i !== index))}
      />

      <div className="flex  gap-1">
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          accept="image/*,application/pdf,.pdf,.txt,.md,.csv,.json,.html,.htm,.css,.js,.jsx,.ts,.tsx,.xml,.yml,.yaml"
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <button
          title="Attach images, PDFs or text files"
          className={`${BUTTON} self-end text-slate-300 hover:text-white bg-surface-secondary p-2 `}
          onClick={() => fileRef.current?.click()}
        >
          <Svg d={ICON.clip} />
        </button>

        <textarea
          ref={areaRef}
          dir={detectDir(text)}

          value={text}
          placeholder="Message…"
          onChange={(event) => setText(event.target.value)}
          onPaste={(event) => {
            const pasted = Array.from(event.clipboardData?.files || []);
            if (pasted.length) {
              event.preventDefault();
              addFiles(pasted);
            }
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              event.keyCode !== 229
            ) {
              event.preventDefault();
              submit();
            }
          }}
          rows={1}
          className="w-full min-h-10 max-h-40 resize-none overflow-y-auto hideScrollBar rounded-lg bg-surface-secondary text-slate-100 text-sm leading-5 px-3 py-2 outline-none"
        />

        {running ? (
          <button
            title="Stop"
            onClick={onStop}
            className={`self-end ${BUTTON} bg-[crimson] text-white`}
          >
            <Svg d={ICON.stop} />
          </button>
        ) : (
          <button
            title="Send"
            disabled={!text.trim() && !files.length}
            onClick={submit}
            className={`self-end ${BUTTON} bg-brand-primary text-white disabled:opacity-40`}
          >
            <Svg d={ICON.send} />
          </button>
        )}
      </div>
    </footer>
  );
});
