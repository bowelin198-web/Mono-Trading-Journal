"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, ImageIcon, X, Expand, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { readImage } from "@/lib/vault";
import { MAX_IMAGES, MAX_IMAGE_BYTES } from "@/lib/image-files";
import type { TradeImage } from "@/lib/trades";
import { useLanguage } from "./language";

type Props = {
  tradeId?: number; images: TradeImage[]; files: File[]; disabled: boolean;
  onImages: (images: TradeImage[]) => void; onFiles: (files: File[]) => void;
};
export default function TradeScreenshots({ tradeId, images, files, disabled, onImages, onFiles }: Props) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [expanded, setExpanded] = useState<{ url: string; name: string } | null>(null);
  const previews = useMemo(() => files.map(file => ({ file, url: URL.createObjectURL(file) })), [files]);
  useEffect(() => () => previews.forEach(preview => URL.revokeObjectURL(preview.url)), [previews]);
  const [urls, setUrls] = useState<Record<string,string>>({});
  useEffect(() => {
    let closed = false; const next: Record<string,string> = {};
    Promise.all(images.map(async image => {
      try { const blob = await readImage(image); if (!closed) next[image.id] = URL.createObjectURL(blob); }
      catch { if (!closed) setError("无法读取截图"); }
    })).then(() => { if (!closed) setUrls(next); });
    return () => { closed = true; Object.values(next).forEach(url => URL.revokeObjectURL(url)); };
  }, [images]);
  function addFiles(selected: File[]) {
    if (disabled || !selected.length) return;
    setError("");
    if (files.length + images.length + selected.length > MAX_IMAGES) { setError("每笔交易最多上传 4 张图片"); return; }
    if (selected.some(file => !["image/png", "image/jpeg", "image/webp"].includes(file.type))) { setError("仅支持 PNG、JPG 或 WebP 图片"); return; }
    if (selected.some(file => !file.size || file.size > MAX_IMAGE_BYTES)) { setError("每张图片需大于 0 且不超过 5 MB"); return; }
    onFiles([...files, ...selected]);
  }
  const count = images.length + files.length;
  return <section className="screenshots-section" aria-label={t("K 线截图")}>
    <div className="form-section-label screenshot-heading"><span>04</span>{t("K 线截图")}<small>{count} / {MAX_IMAGES}</small></div>
    <p className="screenshot-intro">{t("留下入场、持仓或离场时的图表，让复盘回到当时的决策。")}</p>
    <div className={"screenshot-dropzone " + (dragging ? "is-dragging" : "")}
      tabIndex={disabled ? -1 : 0} role="group" aria-label={t("截图上传区，可粘贴剪贴板图片")}
      onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); addFiles(Array.from(event.dataTransfer.files)); }}
      onPaste={event => { const pasted = Array.from(event.clipboardData.files); if (pasted.length) { event.preventDefault(); addFiles(pasted); } }}>
      <ImagePlus size={24} strokeWidth={1.4} aria-hidden="true" />
      <Button type="button" variant="outline" disabled={disabled || count >= MAX_IMAGES} onClick={() => input.current?.click()}>{t("选择图片")}</Button>
      <span>{t("或拖拽到这里 · 点击此区域后可粘贴截图")}</span>
      <small>{t("PNG / JPG / WebP · 每张最多 5 MB · 每笔最多 4 张")}</small>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden disabled={disabled}
        aria-label={t("上传 K 线截图")} onChange={event => { addFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
    </div>
    {error && <p className="screenshot-error" role="alert">{t(error)}</p>}
    {count > 0 && <div className="screenshot-grid">
      {images.map(image => <figure className="screenshot-card" key={image.id}>
        <button type="button" className="screenshot-preview" aria-label={t("放大查看图片") + ": " + image.name}
          disabled={!urls[image.id]} onClick={() => setExpanded({ url: urls[image.id], name: image.name })}>
          <img src={urls[image.id]} alt={image.name} loading="lazy" /><span><Expand size={15} />{t("放大查看")}</span>
        </button>
        <figcaption><ImageIcon size={13} /><span title={image.name}>{image.name}</span><small>{t("已保存")}</small></figcaption>
        <button type="button" disabled={disabled} className="screenshot-remove" aria-label={t("移除图片") + ": " + image.name}
          onClick={() => { onImages(images.filter(item => item.id !== image.id)); setError(""); }}><X size={14} /></button>
      </figure>)}
      {previews.map(({ file, url }, index) => <figure className="screenshot-card" key={url}>
        <button type="button" className="screenshot-preview" aria-label={t("放大查看图片") + ": " + file.name}
          onClick={() => setExpanded({ url, name: file.name })}>
          <img src={url} alt={file.name} /><span><Expand size={15} />{t("放大查看")}</span>
        </button>
        <figcaption><ImageIcon size={13} /><span title={file.name}>{file.name}</span><small>{t("待保存")}</small></figcaption>
        <button type="button" disabled={disabled} className="screenshot-remove" aria-label={t("移除图片") + ": " + file.name}
          onClick={() => { onFiles(files.filter((_, i) => i !== index)); setError(""); }}><X size={14} /></button>
      </figure>)}
    </div>}
    <p className="screenshot-privacy"><LockKeyhole size={12} />{t("图片仅自己可见；添加或移除将在保存记录后生效。")}</p>
    <Dialog open={!!expanded} onOpenChange={open => { if (!open) setExpanded(null); }}>
      <DialogContent className="screenshot-lightbox">
        <DialogHeader><DialogTitle>{t("图表回看")}</DialogTitle><DialogDescription>{expanded?.name}</DialogDescription></DialogHeader>
        {expanded && <div className="screenshot-full"><img src={expanded.url} alt={expanded.name} /></div>}
        <p>{t("可滚动查看原始尺寸，按 Esc 返回交易记录。")}</p>
      </DialogContent>
    </Dialog>
  </section>;
}
