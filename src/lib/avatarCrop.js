// Square avatar crop UI — pan/zoom math and export to JPEG for upload.
const VIEWPORT = 280;
const EXPORT_SIZE = 512;

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });
}

/** Cover scale so the image fills the square viewport at zoom 1. */
export function getAvatarCoverScale(iw, ih, viewport = VIEWPORT) {
  return Math.max(viewport / iw, viewport / ih);
}

/** Pan bounds so the viewport never shows empty space outside the image. */
export function getAvatarPanLimits(iw, ih, zoom, viewport = VIEWPORT) {
  const cover = getAvatarCoverScale(iw, ih, viewport);
  const sw = iw * cover * zoom;
  const sh = ih * cover * zoom;
  return {
    minX: viewport / 2 - sw / 2,
    maxX: sw / 2 - viewport / 2,
    minY: viewport / 2 - sh / 2,
    maxY: sh / 2 - viewport / 2,
  };
}

export function clampAvatarPan(pan, limits) {
  if (!limits) return pan;
  return {
    x: Math.min(limits.maxX, Math.max(limits.minX, pan.x)),
    y: Math.min(limits.maxY, Math.max(limits.minY, pan.y)),
  };
}

/**
 * Draw the visible portion of an image inside a square viewport (pan + zoom) to a File.
 * Always decodes from the source file/blob so exports never reuse a stale img element.
 */
export async function exportSquareAvatarCrop(source, { zoom, panX, panY }) {
  const img =
    source instanceof HTMLImageElement && source.complete && source.naturalWidth
      ? source
      : await loadImageFromBlob(source);

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const limits = getAvatarPanLimits(iw, ih, zoom);
  const { x: panXClamped, y: panYClamped } = clampAvatarPan({ x: panX, y: panY }, limits);

  const cover = getAvatarCoverScale(iw, ih);
  const scale = cover * zoom;
  const sw = iw * scale;
  const sh = ih * scale;
  const dx = VIEWPORT / 2 - sw / 2 + panXClamped;
  const dy = VIEWPORT / 2 - sh / 2 + panYClamped;

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_SIZE;
  canvas.height = EXPORT_SIZE;
  const ctx = canvas.getContext('2d');
  const ratio = EXPORT_SIZE / VIEWPORT;
  ctx.drawImage(img, dx * ratio, dy * ratio, sw * ratio, sh * ratio);

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.92);
  });
  if (!blob) throw new Error('Could not prepare photo');
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
}

export const AVATAR_CROP_VIEWPORT = VIEWPORT;
