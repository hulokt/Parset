// Profile and group avatar storage — WebP compression and public URL resolution.
import { supabase } from './supabaseClient';
import { chatApi } from './chat/chatApi';

const PROFILE_BUCKET = 'profile-avatars';
const GROUP_BUCKET = 'group-avatars';
const AVATAR_MAX_BYTES = 32 * 1024;
const AVATAR_MAX_DIM = 256;
const WEBP_QUALITY = 0.72;
const BIO_MAX = 280;

export { BIO_MAX };

export const PROFILE_AVATAR_UPDATED = 'satlog:profileAvatarUpdated';

export function notifyProfileAvatarUpdated(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PROFILE_AVATAR_UPDATED, { detail }));
}

function supabasePublicUrl(bucket, path) {
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base || !path) return null;
  const clean = path.replace(/^\//, '');
  return `${base}/storage/v1/object/public/${bucket}/${clean}`;
}

/** Resolve stored path or legacy full URL to a loadable image URL. */
export function resolveProfileAvatarUrl(pathOrUrl, cacheBust) {
  if (!pathOrUrl?.trim()) return null;
  if (/^(https?:|data:|blob:)/i.test(pathOrUrl)) {
    if (cacheBust == null || cacheBust === '') return pathOrUrl;
    const sep = pathOrUrl.includes('?') ? '&' : '?';
    return `${pathOrUrl}${sep}v=${encodeURIComponent(String(cacheBust))}`;
  }
  const url = supabasePublicUrl(PROFILE_BUCKET, pathOrUrl);
  if (!url) return null;
  if (cacheBust == null || cacheBust === '') return url;
  return `${url}?v=${encodeURIComponent(String(cacheBust))}`;
}

export function resolveGroupAvatarUrl(pathOrUrl) {
  if (!pathOrUrl?.trim()) return null;
  if (/^(https?:|data:|blob:)/i.test(pathOrUrl)) return pathOrUrl;
  return supabasePublicUrl(GROUP_BUCKET, pathOrUrl);
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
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

async function renderWebp(img, width, height, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
}

export async function compressAvatarToWebp(file) {
  const img = await loadImageFromFile(file);
  let w = img.width;
  let h = img.height;
  const scale = Math.min(1, AVATAR_MAX_DIM / Math.max(w, h));
  w = Math.max(1, Math.round(w * scale));
  h = Math.max(1, Math.round(h * scale));

  let quality = WEBP_QUALITY;
  let blob = await renderWebp(img, w, h, quality);
  for (let i = 0; i < 10 && blob && blob.size > AVATAR_MAX_BYTES; i += 1) {
    quality = Math.max(0.4, quality - 0.08);
    blob = await renderWebp(img, w, h, quality);
  }
  if (!blob) throw new Error('Avatar compression failed');
  if (blob.size > AVATAR_MAX_BYTES) {
    throw new Error('Photo must be under 32 KB after compression. Try a simpler image.');
  }
  return blob;
}

/** New upload path (unique per save so CDN/browser cannot serve a deleted file). */
export function profileAvatarStoragePath(userId) {
  return `${userId}/avatar-${Date.now()}.webp`;
}

/** @deprecated Legacy fixed path; only used when cleaning storage. */
export function profileAvatarPath(userId) {
  return `${userId}/avatar.webp`;
}

/** Remove every avatar object under the user's storage folder. */
export async function clearProfileAvatarStorage(userId) {
  if (!userId) return;
  const { data: listed, error: listErr } = await supabase.storage
    .from(PROFILE_BUCKET)
    .list(userId, { limit: 100 });
  if (listErr) throw new Error(listErr.message || 'Could not list photos');
  const paths = (listed ?? []).map((o) => `${userId}/${o.name}`);
  if (paths.length) {
    const { error } = await supabase.storage.from(PROFILE_BUCKET).remove(paths);
    if (error) throw new Error(error.message || 'Could not remove photos');
  }
}

export function groupAvatarPath(conversationId) {
  return `${conversationId}/avatar.webp`;
}

export async function uploadProfileAvatar(userId, file) {
  if (!userId) throw new Error('Not signed in');
  await clearProfileAvatarStorage(userId);
  const blob = await compressAvatarToWebp(file);
  const path = profileAvatarStoragePath(userId);
  const { error } = await supabase.storage
    .from(PROFILE_BUCKET)
    .upload(path, blob, {
      contentType: 'image/webp',
      upsert: false,
      cacheControl: '3600',
    });
  if (error) throw new Error(error.message || 'Upload failed');
  return path;
}

export async function removeProfileAvatar(userId) {
  if (!userId) throw new Error('Not signed in');
  await clearProfileAvatarStorage(userId);
  return null;
}

export async function uploadGroupAvatar(conversationId, file) {
  const blob = await compressAvatarToWebp(file);
  const path = groupAvatarPath(conversationId);
  const { storage_path, token, signed_url } = await chatApi('createGroupAvatarUpload', {
    conversation_id: conversationId,
    size_bytes: blob.size,
  });
  const { error } = await supabase.storage
    .from(GROUP_BUCKET)
    .uploadToSignedUrl(storage_path, token, blob, {
      contentType: 'image/webp',
      upsert: true,
    });
  if (error) {
    if (signed_url) {
      const res = await fetch(signed_url, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/webp' },
        body: blob,
      });
      if (!res.ok) throw new Error('Group photo upload failed');
    } else {
      throw new Error(error.message || 'Group photo upload failed');
    }
  }
  return storage_path;
}
