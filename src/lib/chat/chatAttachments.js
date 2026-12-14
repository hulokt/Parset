// Chat attachment upload — compress images and validate size before storage.
import { supabase } from '../supabaseClient';

import { chatApi } from './chatApi';

import {

  MAX_ATTACHMENTS_PER_MESSAGE,

  MAX_SINGLE_ATTACHMENT_BYTES,

  MAX_TOTAL_ATTACHMENT_BYTES,

} from './convCacheUtils';



const IMAGE_MAX_DIM = 960;

const WEBP_QUALITY = 0.62;



const ALLOWED = new Set([

  'image/jpeg',

  'image/png',

  'image/webp',

  'text/plain',

]);



export function validateChatFile(file) {

  if (!file) return 'No file selected';

  if (!ALLOWED.has(file.type)) return 'File type not allowed';

  if (file.type === 'text/plain' && file.size > MAX_SINGLE_ATTACHMENT_BYTES) {

    return 'File must be under 100 KB';

  }

  return null;

}



export function validatePendingBatch(pendingItems) {

  if (!pendingItems.length) return null;

  if (pendingItems.length > MAX_ATTACHMENTS_PER_MESSAGE) {

    return `Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} attachments per message`;

  }

  for (const item of pendingItems) {

    const size = item.prepared?.size_bytes ?? 0;

    if (size > MAX_SINGLE_ATTACHMENT_BYTES) {

      return `${item.filename || 'Attachment'} must be under 100 KB`;

    }

  }

  const total = pendingItems.reduce((s, p) => s + (p.prepared?.size_bytes ?? 0), 0);

  if (total > MAX_TOTAL_ATTACHMENT_BYTES) {

    return 'Total attachment size must be under 400 KB';

  }

  return null;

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



function blobToDataUrl(blob) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () => reject(new Error('Could not read image for preview'));

    reader.readAsDataURL(blob);

  });

}



export async function compressImageToWebp(file) {

  const img = await loadImageFromFile(file);

  let baseW = img.width;

  let baseH = img.height;

  let scale = Math.min(1, IMAGE_MAX_DIM / Math.max(baseW, baseH));

  let width = Math.max(1, Math.round(baseW * scale));

  let height = Math.max(1, Math.round(baseH * scale));



  let blob = null;

  let quality = WEBP_QUALITY;



  for (let attempt = 0; attempt < 12; attempt += 1) {

    blob = await renderWebp(img, width, height, quality);

    if (blob && blob.size <= MAX_SINGLE_ATTACHMENT_BYTES) break;

    if (quality > 0.28) {

      quality -= 0.06;

    } else if (width > 320 && height > 320) {

      width = Math.round(width * 0.85);

      height = Math.round(height * 0.85);

      quality = WEBP_QUALITY;

    } else {

      break;

    }

  }



  if (!blob) throw new Error('Image compression failed');

  if (blob.size > MAX_SINGLE_ATTACHMENT_BYTES) {

    throw new Error('Image must be under 100 KB after compression. Try a smaller image.');

  }



  const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';

  return {

    blob,

    filename: `${baseName}.webp`,

    mime_type: 'image/webp',

    size_bytes: blob.size,

    width,

    height,

    original_size_bytes: file.size,

  };

}



async function prepareFilePayload(file) {

  if (file.type.startsWith('image/')) {

    return compressImageToWebp(file);

  }

  if (file.size > MAX_SINGLE_ATTACHMENT_BYTES) {

    throw new Error('File must be under 100 KB');

  }

  return {

    blob: file,

    filename: file.name,

    mime_type: file.type,

    size_bytes: file.size,

    width: null,

    height: null,

    original_size_bytes: file.size,

  };

}



/** Prepare local preview + compressed payload — no upload yet. */

export async function preparePendingAttachment(file) {

  const err = validateChatFile(file);

  if (err) throw new Error(err);

  const prepared = await prepareFilePayload(file);

  const previewUrl = prepared.mime_type.startsWith('image/')

    ? await blobToDataUrl(prepared.blob)

    : null;

  return {

    id: crypto.randomUUID(),

    file,

    prepared,

    previewUrl,

    type: prepared.mime_type.startsWith('image/') ? 'image' : 'file',

    originalSize: file.size,

    compressedSize: prepared.size_bytes,

    filename: prepared.filename,

  };

}



async function uploadPreparedBlob(conversationId, prepared) {

  if (prepared.size_bytes > MAX_SINGLE_ATTACHMENT_BYTES) {

    throw new Error(`${prepared.filename} must be under 100 KB`);

  }



  const { storage_path, token, signed_url } = await chatApi('createAttachmentUpload', {

    conversation_id: conversationId,

    filename: prepared.filename,

    mime_type: prepared.mime_type,

    size_bytes: prepared.size_bytes,

  });



  const { error: uploadError } = await supabase.storage

    .from('chat-attachments')

    .uploadToSignedUrl(storage_path, token, prepared.blob, {

      contentType: prepared.mime_type,

      upsert: false,

    });



  if (uploadError) {

    if (signed_url) {

      const res = await fetch(signed_url, {

        method: 'PUT',

        headers: { 'Content-Type': prepared.mime_type },

        body: prepared.blob,

      });

      if (!res.ok) throw new Error(`Upload failed for ${prepared.filename}`);

    } else {

      throw new Error(uploadError.message || `Upload failed for ${prepared.filename}`);

    }

  }



  return {

    type: prepared.mime_type.startsWith('image/') ? 'image' : 'file',

    storage_path,

    filename: prepared.filename,

    mime_type: prepared.mime_type,

    size_bytes: prepared.size_bytes,

    width: prepared.width,

    height: prepared.height,

    thumbnail_path: null,

    created_at: new Date().toISOString(),

  };

}



/** Upload all prepared attachments on Send — one message, multiple files. */

export async function uploadPreparedAttachments(conversationId, pendingItems) {

  const batchErr = validatePendingBatch(pendingItems);

  if (batchErr) throw new Error(batchErr);



  const attachments = [];

  for (const item of pendingItems) {

    if (!item.prepared) throw new Error(`Missing prepared data for ${item.filename}`);

    attachments.push(await uploadPreparedBlob(conversationId, item.prepared));

  }

  return attachments;

}



const signedUrlCache = new Map();



export async function getAttachmentSignedUrl(conversationId, storagePath) {

  const key = `${conversationId}:${storagePath}`;

  const cached = signedUrlCache.get(key);

  if (cached && cached.expiresAt > Date.now() + 60_000) {

    return cached.url;

  }

  const { signed_url } = await chatApi('getAttachmentSignedUrl', {

    conversation_id: conversationId,

    storage_path: storagePath,

  });

  signedUrlCache.set(key, { url: signed_url, expiresAt: Date.now() + 3500_000 });

  return signed_url;

}



export function formatFileSize(bytes) {

  if (!bytes) return '';

  if (bytes < 1024) return `${bytes} B`;

  return `${(bytes / 1024).toFixed(1)} KB`;

}



export function revokePendingPreview(_item) {

  /* data: URLs need no revoke */

}

