'use client';
import { useEffect, useId, useState } from 'react';

/** Canvas crop is centered by default and compressed before the resulting data URL reaches IndexedDB. */
export default function AvatarPicker({ value, onChange, title = 'Profile portrait', allowRemove = true }: { value: string | null; onChange: (value: string | null) => void; title?: string; allowRemove?: boolean }) {
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(value);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!file) { setPreview(value); return; }
    let cancelled = false; const url = URL.createObjectURL(file); const img = new Image(); setWorking(true); setError('');
    img.onload = () => {
      if (cancelled) return;
      try {
        const w = img.naturalWidth, h = img.naturalHeight, target = 3 / 4;
        if (!w || !h || w * h > 80_000_000) throw new Error('This image is too large to process safely. Choose a smaller image.');
        let cw = w, ch = h;
        if (w / h > target) cw = h * target; else ch = w / target;
        cw /= zoom; ch /= zoom;
        const sx = Math.max(0, Math.min(w - cw, (w - cw) / 2 + x * (w - cw) / 2));
        const sy = Math.max(0, Math.min(h - ch, (h - ch) / 2 + y * (h - ch) / 2));
        const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 640;
        const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Image preview is unavailable in this browser.');
        ctx.fillStyle = '#11161a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, sx, sy, cw, ch, 0, 0, canvas.width, canvas.height);
        const encoded = canvas.toDataURL('image/jpeg', 0.82);
        if (!cancelled) setPreview(encoded);
      } catch (e) { if (!cancelled) { setPreview(null); setError((e as Error).message || 'That image could not be prepared.'); } }
      finally { if (!cancelled) setWorking(false); }
    };
    img.onerror = () => { if (!cancelled) { setWorking(false); setPreview(null); setError('This image could not be opened. Try a JPEG, PNG or WebP image.'); } };
    img.src = url;
    return () => { cancelled = true; URL.revokeObjectURL(url); };
  }, [file, value, zoom, x, y]);

  const choose = (picked?: File) => {
    setError(''); if (!picked) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(picked.type)) { setError('Choose a JPEG, PNG or WebP image.'); return; }
    if (picked.size > 12 * 1024 * 1024) { setError('Choose an image smaller than 12 MB.'); return; }
    setFile(picked); setZoom(1); setX(0); setY(0);
  };
  const save = () => { if (!preview || !file || working) return; onChange(preview); setFile(null); setZoom(1); setX(0); setY(0); setError(''); };
  const remove = () => { setFile(null); setPreview(null); setError(''); onChange(null); };

  return <div className="avatar-editor">
    <div className="avatar-preview" aria-label="Cropped portrait preview">{preview ? <img src={preview} alt="Preview of your cropped profile portrait" /> : <img src="/avatar-default.svg" alt="Original ASCENSION hunter artwork will remain as your profile portrait" />}</div>
    <div className="avatar-tools">
      <label className="check" htmlFor={inputId}>{file ? 'Replace selected image' : value ? 'Choose a replacement image' : 'Choose an optional portrait'}</label>
      <input id={inputId} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => choose(e.target.files?.[0])} />
      <p className="muted avatar-help">Preview and adjust the center crop before saving. Images are compressed locally and stored on this device.</p>
      {file && <div className="crop-controls">
        <label>Zoom <input aria-label="Portrait crop zoom" type="range" min="1" max="2.5" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
        <label>Horizontal crop <input aria-label="Portrait crop horizontal position" type="range" min="-1" max="1" step="0.05" value={x} onChange={e => setX(Number(e.target.value))} /></label>
        <label>Vertical crop <input aria-label="Portrait crop vertical position" type="range" min="-1" max="1" step="0.05" value={y} onChange={e => setY(Number(e.target.value))} /></label>
        <div className="row"><button type="button" className="btn" onClick={save} disabled={!preview || working}>{working ? 'Preparing…' : 'Save cropped portrait'}</button><button type="button" className="ghost" onClick={() => { setFile(null); setError(''); }} disabled={working}>Cancel</button></div>
      </div>}
      {allowRemove && value && !file && <button type="button" className="ghost sm" onClick={remove}>Remove portrait</button>}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  </div>;
}
