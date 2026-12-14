/**
 * Normalize YouTube links for catalog / quiz video explanations.
 * DB stores canonical watch URLs; embed URLs are derived in the UI only.
 */

const YT_HOST = /^(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{6,20})/i
const YT_SHORT = /^(?:https?:\/\/)?(?:www\.)?youtu\.be\/([a-zA-Z0-9_-]{6,20})/i
const YT_EMBED = /^(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{6,20})/i

export function extractYoutubeVideoId(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null
  const s = input.trim()
  if (!s) return null
  let m = s.match(YT_HOST)
  if (m?.[1]) return m[1]
  m = s.match(YT_SHORT)
  if (m?.[1]) return m[1]
  m = s.match(YT_EMBED)
  if (m?.[1]) return m[1]
  /** Standalone IDs from the DB are almost always 11 chars (YouTube standard). */
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s
  return null
}

export function toYoutubeWatchUrl(videoIdOrUrl: string | null | undefined): string | null {
  const id = extractYoutubeVideoId(videoIdOrUrl ?? '')
  if (!id) return null
  return `https://www.youtube.com/watch?v=${id}`
}

export function toYoutubeEmbedUrl(videoIdOrUrl: string | null | undefined): string | null {
  const id = extractYoutubeVideoId(videoIdOrUrl ?? '')
  if (!id) return null
  return `https://www.youtube.com/embed/${id}`
}
