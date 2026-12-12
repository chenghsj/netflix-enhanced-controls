import { createFeatureAnnouncement } from '@/shared/feature-announcement'

export const SUBTITLE_OPTIONS_HASH = '#subtitle-navigation'

export const subtitleNavigationAnnouncement = createFeatureAnnouncement({
  id: 'subtitle-navigation',
  introducedIn: '0.6.3',
  isEnabled: settings => settings.subtitleNavigation.enabled,
})

export const subtitleBackgroundAnnouncement = createFeatureAnnouncement({
  id: 'subtitle-background',
  introducedIn: '0.7.6',
})

// The sidebar tracks the latest announcement. A fixes-only release leaves it unchanged.
export const whatsNewAnnouncement = subtitleBackgroundAnnouncement
export const FEATURE_ANNOUNCEMENTS = [subtitleNavigationAnnouncement, whatsNewAnnouncement] as const
