import { isFeatureHidden, SECONDARY_SUBTITLE_TARGET } from './feature-management'
import { FEATURE_MANAGEMENT_COPY } from './feature-management-copy'
import { getCopy } from './i18n'
import { SECONDARY_SUBTITLES_COPY } from './secondary-subtitles-copy'
import { formatKeyBinding } from './shortcut-bindings'
import type { Locale, ShortcutSettings } from './shortcut-types'

const copy = {
  en: {
    setup: 'Enable Netflix subtitles, then turn on dual subtitles and pick a language.',
    shortcut: 'Press {key} to show or hide the second language.',
  },
  'zh-TW': {
    setup: '開啟 Netflix 主字幕，再啟用雙語字幕並選語言。',
    shortcut: '按 {key} 顯示或隱藏副字幕。',
  },
  'zh-CN': {
    setup: '开启 Netflix 主字幕，再启用双语字幕并选择语言。',
    shortcut: '按 {key} 显示或隐藏第二字幕。',
  },
  ja: {
    setup: 'Netflix の字幕をオンにし、二言語字幕を有効にして言語を選びます。',
    shortcut: '{key} で第2字幕の表示を切り替えます。',
  },
  ko: {
    setup: 'Netflix 자막을 켠 뒤 이중 자막을 켜고 언어를 선택하세요.',
    shortcut: '{key}로 보조 자막을 표시하거나 숨기세요.',
  },
  es: {
    setup: 'Activa los subtítulos de Netflix y luego los bilingües para elegir otro idioma.',
    shortcut: 'Pulsa {key} para mostrar u ocultar el segundo idioma.',
  },
  'pt-BR': {
    setup: 'Ative as legendas da Netflix e depois as bilíngues para escolher outro idioma.',
    shortcut: 'Pressione {key} para mostrar ou ocultar a segunda legenda.',
  },
  fr: {
    setup: 'Activez les sous-titres Netflix, puis les sous-titres bilingues et choisissez une langue.',
    shortcut: 'Appuyez sur {key} pour afficher ou masquer la deuxième langue.',
  },
  de: {
    setup: 'Aktiviere zuerst die Netflix-Untertitel, dann zweisprachige Untertitel und wähle eine Sprache.',
    shortcut: 'Mit {key} blendest du die zweite Sprache ein oder aus.',
  },
  id: {
    setup: 'Aktifkan subtitel Netflix, lalu aktifkan subtitel dwibahasa dan pilih bahasa kedua.',
    shortcut: 'Tekan {key} untuk menampilkan atau menyembunyikan subtitel kedua.',
  },
} satisfies Record<Locale, { setup: string; shortcut: string }>

export function getDualSubtitlesNews(locale: Locale, settings: ShortcutSettings) {
  const { title } = SECONDARY_SUBTITLES_COPY[locale]
  if (isFeatureHidden(settings, SECONDARY_SUBTITLE_TARGET)) {
    return { title, description: [getCopy(locale).shortcutGroups.subtitles, FEATURE_MANAGEMENT_COPY[locale].manage, title].join(' → ') }
  }
  const { setup, shortcut } = copy[locale]
  const binding = settings.bindings[SECONDARY_SUBTITLE_TARGET.action]
  const description = settings.enabled && binding.enabled && binding.key && settings.secondarySubtitleLanguage
    ? shortcut.replace('{key}', () => formatKeyBinding(binding.key)) : setup
  return { title, description }
}
