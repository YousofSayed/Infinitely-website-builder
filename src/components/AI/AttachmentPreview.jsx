import React, { memo, useEffect, useMemo, useState } from "react";

// Previews for chat attachments. New, self-contained components:
//   <AttachmentChips files={files} onRemove={(index) => ...} />   above the message box (File objects)
//   <AttachmentGallery attachments={message.attachments} />       inside a chat message (saved attachments)

const size = (bytes) => (bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const isImage = (file) => String(file.type || "").startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name || "");
const icon = (name, type) => (/pdf/i.test(type) || /\.pdf$/i.test(name) ? "📄" : "📝");

export const AttachmentChips = memo(function AttachmentChips({ files = [], onRemove }) {
  const items = useMemo(() => files.map((file) => ({ file, url: isImage(file) ? URL.createObjectURL(file) : null })), [files]);
  useEffect(() => () => items.forEach((item) => item.url && URL.revokeObjectURL(item.url)), [items]);
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2 p-1" data-testid="attachment-chips">
      {items.map(({ file, url }, index) => (
        <div key={`${file.name}-${index}`} className="relative" title={`${file.name} (${size(file.size)})`}>
          {url ? (
            <img src={url} alt={file.name} className="h-16 w-16 object-cover rounded-lg border border-slate-600 bg-surface-secondary" />
          ) : (
            <div className="h-16 max-w-[150px] flex items-center gap-1.5 px-2 rounded-lg bg-surface-secondary border border-slate-600 text-slate-200 text-[11px]">
              <span className="text-lg">{icon(file.name, file.type)}</span>
              <span className="truncate">{file.name}</span>
            </div>
          )}
          <button
            type="button"
            aria-label={`Remove ${file.name}`}
            onClick={() => onRemove?.(index)}
            className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-black/80 text-white text-xs leading-none flex items-center justify-center hover:bg-[crimson]"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
});

export const AttachmentGallery = memo(function AttachmentGallery({ attachments }) {
  const [open, setOpen] = useState(null);
  useEffect(() => {
    if (!open) return;
    const close = (event) => event.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  if (!Array.isArray(attachments) || !attachments.length) return null;
  // Older chats stored just file names; newer ones store objects with a thumbnail.
  const normalized = attachments.map((item) => (typeof item === "string" ? { name: item, kind: "file" } : item)).filter(Boolean);
  const images = normalized.filter((item) => item.kind === "image" && item.dataUrl);
  const files = normalized.filter((item) => !(item.kind === "image" && item.dataUrl));

  return (
    <>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-1" data-testid="attachment-gallery">
          {images.map((image) => (
            <button key={image.id || image.name} type="button" onClick={() => setOpen(image)} title={image.name} className="rounded-lg overflow-hidden border border-white/20">
              <img src={image.dataUrl} alt={image.name} className="max-h-40 max-w-[200px] object-cover cursor-zoom-in" />
            </button>
          ))}
        </div>
      )}
      {files.length > 0 && (
        <p className="text-[11px] opacity-80 mb-1">
          {files.map((item) => `${icon(item.name, item.mediaType || "")} ${item.name}`).join("  ")}
        </p>
      )}
      {open && (
        <div role="dialog" className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4 cursor-zoom-out" onClick={() => setOpen(null)}>
          <img src={open.dataUrl} alt={open.name} className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg" />
        </div>
      )}
    </>
  );
});
