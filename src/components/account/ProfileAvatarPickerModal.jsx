// Crop and export a square avatar before upload.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AVATAR_CROP_VIEWPORT,
  clampAvatarPan,
  exportSquareAvatarCrop,
  getAvatarCoverScale,
  getAvatarPanLimits,
} from '../../lib/avatarCrop';

function fileIdentity(file) {
  if (!file) return '';
  return `${file.name}-${file.size}-${file.lastModified}`;
}

export default function ProfileAvatarPickerModal({
  open,
  file,
  onClose,
  onConfirm,
  busy = false,
}) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [imgReady, setImgReady] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [exporting, setExporting] = useState(false);
  const dragStart = useRef(null);
  const fileKey = fileIdentity(file);

  const panLimits = useMemo(() => {
    if (!imgSize.w || !imgSize.h) return null;
    return getAvatarPanLimits(imgSize.w, imgSize.h, zoom);
  }, [imgSize.w, imgSize.h, zoom]);

  const applyPan = useCallback(
    (next) => clampAvatarPan(next, panLimits),
    [panLimits],
  );

  useEffect(() => {
    if (!open || !file) {
      setPreviewUrl(null);
      setImgReady(false);
      setImgSize({ w: 0, h: 0 });
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImgReady(false);
    setImgSize({ w: 0, h: 0 });
    return () => URL.revokeObjectURL(url);
  }, [open, file, fileKey]);

  useEffect(() => {
    if (!panLimits) return;
    setPan((p) => clampAvatarPan(p, panLimits));
  }, [panLimits]);

  const onImgLoad = (e) => {
    const img = e.currentTarget;
    setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
    setImgReady(true);
  };

  const pointerDown = (e) => {
    if (!imgReady || !panLimits) return;
    e.preventDefault();
    setDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const pointerMove = useCallback(
    (e) => {
      if (!dragging || !dragStart.current || !panLimits) return;
      setPan(
        applyPan({
          x: e.clientX - dragStart.current.x,
          y: e.clientY - dragStart.current.y,
        }),
      );
    },
    [dragging, panLimits, applyPan],
  );

  const pointerUp = useCallback(() => {
    setDragging(false);
    dragStart.current = null;
  }, []);

  useEffect(() => {
    if (!dragging) return undefined;
    window.addEventListener('pointermove', pointerMove);
    window.addEventListener('pointerup', pointerUp);
    return () => {
      window.removeEventListener('pointermove', pointerMove);
      window.removeEventListener('pointerup', pointerUp);
    };
  }, [dragging, pointerMove, pointerUp]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy && !exporting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, busy, exporting]);

  const handleConfirm = async () => {
    if (!file) return;
    setExporting(true);
    try {
      const cropped = await exportSquareAvatarCrop(file, {
        zoom,
        panX: pan.x,
        panY: pan.y,
      });
      await onConfirm(cropped);
    } finally {
      setExporting(false);
    }
  };

  const handleZoomChange = (nextZoom) => {
    setZoom(nextZoom);
    if (!imgSize.w || !imgSize.h) return;
    const limits = getAvatarPanLimits(imgSize.w, imgSize.h, nextZoom);
    setPan((p) => clampAvatarPan(p, limits));
  };

  if (!open || !file) return null;

  const cover = imgSize.w && imgSize.h ? getAvatarCoverScale(imgSize.w, imgSize.h) : 1;
  const displayW = imgSize.w * cover * zoom;
  const displayH = imgSize.h * cover * zoom;

  const disabled = busy || exporting || !imgReady;

  return createPortal(
    <div
      className="app-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-picker-title"
      onClick={() => {
        if (!busy && !exporting) onClose();
      }}
    >
      <div
        className="app-modal profile-avatar-picker-modal w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="avatar-picker-title"
          className="font-[family-name:var(--font-display)] text-[20px] font-light text-[var(--ink)] m-0"
        >
          Adjust profile photo
        </h2>
        <p className="mt-2 mb-4 text-[13px] text-[var(--muted)]">
          Drag to reposition. Use the slider to zoom in or out.
        </p>

        <div
          className="profile-avatar-picker-viewport"
          style={{ width: AVATAR_CROP_VIEWPORT, height: AVATAR_CROP_VIEWPORT }}
          onPointerDown={pointerDown}
        >
          {previewUrl && (
            <img
              key={fileKey}
              src={previewUrl}
              alt=""
              draggable={false}
              className="profile-avatar-picker-image"
              style={{
                width: displayW || undefined,
                height: displayH || undefined,
                left: `calc(50% + ${pan.x}px)`,
                top: `calc(50% + ${pan.y}px)`,
                transform: 'translate(-50%, -50%)',
                cursor: dragging ? 'grabbing' : imgReady ? 'grab' : 'default',
                visibility: imgReady ? 'visible' : 'hidden',
              }}
              onLoad={onImgLoad}
            />
          )}
        </div>

        <label className="mt-4 block text-[12px] font-medium text-[var(--muted)]">
          Zoom
          <input
            type="range"
            min={1}
            max={3}
            step={0.02}
            value={zoom}
            disabled={disabled}
            className="profile-avatar-picker-zoom mt-2 w-full"
            onChange={(e) => handleZoomChange(Number(e.target.value))}
          />
        </label>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="app-btn-secondary"
            disabled={busy || exporting}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="app-btn-primary"
            disabled={disabled}
            onClick={handleConfirm}
          >
            {busy || exporting ? 'Saving…' : 'Save photo'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
