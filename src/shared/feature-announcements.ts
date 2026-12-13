import { createFeatureAnnouncement } from '@/shared/feature-announcement'

export const SUBTITLE_OPTIONS_HASH = '#subtitle-navigation'

export const subtitleNavigationAnnouncement = createFeatureAnnouncement({
  id: 'subtitle-navigation',
  introducedIn: '0.6.3',
  isEnabled: settings => settings.subtitleNavigation.enabled,
})

export const subtitleBackgroundAnnouncement = createFeatureAnnouncement({
  id: 'subtitle-background',
  introducedIn: '0.8.0',
})

export const dualSubtitlesAnnouncement = createFeatureAnnouncement({
  id: 'dual-subtitles',
  introducedIn: '0.8.0',
  isEnabled: settings => settings.secondarySubtitlesEnabled,
})

export const FEATURE_ANNOUNCEMENTS = [subtitleNavigationAnnouncement, subtitleBackgroundAnnouncement, dualSubtitlesAnnouncement] as const
