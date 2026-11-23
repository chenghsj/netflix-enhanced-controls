export const NETFLIX_PAGE_HOST_PERMISSIONS = ['*://*.netflix.com/*'] as const
export const NETFLIX_CAPTION_ACCESS_MESSAGE = 'CHECK_NETFLIX_CAPTION_ACCESS'

// Optional CDN access is requested when the user enables subtitle navigation or selects a secondary subtitle.
export const NETFLIX_CAPTION_HOST_PERMISSIONS = [
  'https://*.nflxvideo.net/*',
] as const
