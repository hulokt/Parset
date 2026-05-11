import { describe, expect, it } from 'vitest'
import { extractYoutubeVideoId, toYoutubeEmbedUrl, toYoutubeWatchUrl } from '../../lib/youtubeUrl'

describe('youtubeUrl', () => {
  it('extracts id from watch, short, embed, and raw id', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=NGYchdL1A9I')).toBe('NGYchdL1A9I')
    expect(extractYoutubeVideoId('https://youtu.be/NGYchdL1A9I')).toBe('NGYchdL1A9I')
    expect(extractYoutubeVideoId('https://www.youtube.com/embed/NGYchdL1A9I')).toBe('NGYchdL1A9I')
    expect(extractYoutubeVideoId('NGYchdL1A9I')).toBe('NGYchdL1A9I')
  })

  it('normalizes to watch and embed URLs', () => {
    expect(toYoutubeWatchUrl('NGYchdL1A9I')).toBe('https://www.youtube.com/watch?v=NGYchdL1A9I')
    expect(toYoutubeEmbedUrl('https://youtu.be/NGYchdL1A9I')).toBe('https://www.youtube.com/embed/NGYchdL1A9I')
  })

  it('returns null for empty or invalid', () => {
    expect(toYoutubeWatchUrl('')).toBeNull()
    expect(toYoutubeWatchUrl(null)).toBeNull()
    expect(extractYoutubeVideoId('not-a-url')).toBeNull()
  })
})
