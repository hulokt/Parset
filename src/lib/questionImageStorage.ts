// Upload question images to Supabase storage; signed URLs are cached separately from detail cache.
import { logSupabasePayload, supabase } from './supabaseClient'

const BUCKET = 'question-images'
const SIGNED_URL_TTL_SECONDS = 60 * 60
const SIGNED_URL_CACHE_SAFETY_SECONDS = 30
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>()
const signedUrlInflight = new Map<string, Promise<string | null>>()

type ImageKind = 'passage' | 'explanation'
type QuestionScope = 'user' | 'catalog'

type UploadContext = {
  scope: QuestionScope
  userId?: string | null
  questionId: string
  kind: ImageKind
}

const isDataImage = (value: string) => /^data:image\//i.test(value)
const isHttpUrl = (value: string) => /^https?:\/\//i.test(value)
const isStoragePath = (value: string) =>
  /^(users|catalog)\/[^/]+\/.+\.webp$/i.test(value.trim())

const dataUrlToBlob = async (dataUrl: string): Promise<Blob> => {
  const response = await fetch(dataUrl)
  return response.blob()
}

const blobToWebp = async (blob: Blob, quality = 0.82): Promise<Blob> => {
  const imageBitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = imageBitmap.width
  canvas.height = imageBitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to create image canvas context')
  ctx.drawImage(imageBitmap, 0, 0)
  imageBitmap.close()
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (out) => {
        if (!out) {
          reject(new Error('Failed to encode image as WebP'))
          return
        }
        resolve(out)
      },
      'image/webp',
      quality,
    )
  })
}

const normalizeToBlob = async (source: string): Promise<Blob | null> => {
  if (!source || typeof source !== 'string') return null
  if (isDataImage(source)) return dataUrlToBlob(source)
  if (isHttpUrl(source)) {
    const response = await fetch(source)
    if (!response.ok) throw new Error(`Failed to fetch image (${response.status})`)
    return response.blob()
  }
  return null
}

const buildPath = ({ scope, userId, questionId, kind }: UploadContext): string => {
  const imageId = crypto.randomUUID()
  if (scope === 'catalog') {
    return `catalog/${questionId}/${kind}/${imageId}.webp`
  }
  if (!userId) throw new Error('userId is required for user question image uploads')
  return `users/${userId}/${questionId}/${kind}/${imageId}.webp`
}

export async function uploadQuestionImage(
  source: string,
  context: UploadContext,
): Promise<string | null> {
  if (!source || typeof source !== 'string') return null
  if (isStoragePath(source)) return source.trim()

  const inputBlob = await normalizeToBlob(source)
  if (!inputBlob) return null
  const webpBlob = await blobToWebp(inputBlob)
  const targetPath = buildPath(context)

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(targetPath, webpBlob, { contentType: 'image/webp', upsert: false })
  if (error) throw error
  return targetPath
}

export async function getQuestionImageSignedUrl(path: string | null | undefined): Promise<string | null> {
  if (!path || typeof path !== 'string') return null
  const trimmed = path.trim()
  if (!trimmed) return null
  if (!isStoragePath(trimmed)) return trimmed
  const now = Date.now()
  const cached = signedUrlCache.get(trimmed)
  if (cached && cached.expiresAt > now) return cached.url
  const inFlight = signedUrlInflight.get(trimmed)
  if (inFlight) return inFlight

  const request = (async () => {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(trimmed, SIGNED_URL_TTL_SECONDS)
    if (error || !data?.signedUrl) return null
    logSupabasePayload(
      'question-images',
      `storage:${BUCKET}`,
      'detail',
      'createSignedUrl',
      [{ path: trimmed }],
      { heavyFieldsIncluded: false },
    )
    signedUrlCache.set(trimmed, {
      url: data.signedUrl,
      // Refresh slightly before token expiry to avoid edge expiration errors.
      expiresAt: now + (SIGNED_URL_TTL_SECONDS - SIGNED_URL_CACHE_SAFETY_SECONDS) * 1000,
    })
    return data.signedUrl
  })()
  signedUrlInflight.set(trimmed, request)
  try {
    return await request
  } finally {
    signedUrlInflight.delete(trimmed)
  }
}

export const questionImageBucket = BUCKET
export const isQuestionImageStoragePath = isStoragePath
