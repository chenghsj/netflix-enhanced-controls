import { isFeatureHidden } from './feature-management'
import { FEATURE_MANAGEMENT_COPY } from './feature-management-copy'
import { getCopy } from './i18n'
import { formatKeyBinding } from './shortcut-bindings'
import type { Locale, ShortcutSettings } from './shortcut-types'

const copy = {
  en: {
    title: 'Custom subtitle backgrounds',
    active: 'Press {key} to change the primary subtitle background opacity.',
    setup: 'In Subtitles, set a shortcut for background opacity.',
  },
  'zh-TW': {
    title: '自訂字幕背景',
    active: '按 {key} 切換主字幕背景深淺。',
    setup: '可自訂主字幕背景深淺與快捷鍵。',
  },
  'zh-CN': {
    title: '自定义字幕背景',
    active: '按 {key} 切换主字幕背景深浅。',
    setup: '可自定义主字幕背景深浅和快捷键。',
  },
  ja: {
    title: '字幕の背景をカスタマイズ',
    active: '{key} で主字幕の背景の濃さを切り替えます。',
    setup: '主字幕の背景の濃さとショートカットを設定できます。',
  },
  ko: {
    title: '자막 배경 맞춤 설정',
    active: '{key}로 기본 자막의 배경 불투명도를 바꾸세요.',
    setup: '기본 자막의 배경 불투명도와 단축키를 설정하세요.',
  },
  es: {
    title: 'Personaliza el fondo de los subtítulos',
    active: 'Pulsa {key} para cambiar la opacidad del fondo de los subtítulos principales.',
    setup: 'Configura la opacidad del fondo y su atajo.',
  },
  'pt-BR': {
    title: 'Personalize o fundo das legendas',
    active: 'Pressione {key} para mudar a opacidade do fundo da legenda principal.',
    setup: 'Ajuste a opacidade do fundo e defina um atalho.',
  },
  fr: {
    title: 'Personnalisez le fond des sous-titres',
    active: 'Appuyez sur {key} pour changer l’opacité du fond des sous-titres principaux.',
    setup: 'Réglez l’opacité du fond et choisissez un raccourci.',
  },
  de: {
    title: 'Untertitelhintergrund anpassen',
    active: 'Mit {key} änderst du die Deckkraft des Hintergrunds der Hauptuntertitel.',
    setup: 'Stelle die Deckkraft des Hintergrunds und das Tastenkürzel ein.',
  },
  id: {
    title: 'Sesuaikan latar subtitel',
    active: 'Tekan {key} untuk mengubah opasitas latar subtitel utama.',
    setup: 'Atur opasitas latar dan pintasannya.',
  },
} satisfies Record<Locale, { title: string; active: string; setup: string }>

export function getSubtitleBackgroundNews(locale: Locale, settings: ShortcutSettings) {
  const { title, active, setup } = copy[locale]
  const binding = settings.bindings.cycleSubtitleBackground
  if (isFeatureHidden(settings, { group: 'general', action: 'cycleSubtitleBackground' })) {
    const labels = getCopy(locale)
    return { title, description: [labels.shortcutGroups.subtitles, FEATURE_MANAGEMENT_COPY[locale].manage,
      labels.actions.cycleSubtitleBackground].join(' → ') }
  }
  const description = settings.enabled && binding.enabled && binding.key
    ? active.replace('{key}', () => formatKeyBinding(binding.key)) : setup
  return { title, description }
}
