import { isFeatureHidden } from './feature-management'
import { FEATURE_MANAGEMENT_COPY } from './feature-management-copy'
import { getCopy } from './i18n'
import { formatKeyBinding } from './shortcut-bindings'
import type { Locale, ShortcutSettings } from './shortcut-types'

const copy = {
  en: {
    title: 'Custom subtitle backgrounds',
    active: 'Press {key} to change background opacity. Customize the levels and their order.',
    setup: 'In Subtitles, set a shortcut and choose which background opacity levels to cycle through.',
  },
  'zh-TW': {
    title: '自訂字幕背景',
    active: '按 {key} 切換字幕背景深淺，也能自訂不透明度和切換順序。',
    setup: '到「字幕」設定快捷鍵，自訂背景的不透明度和切換順序。',
  },
  'zh-CN': {
    title: '自定义字幕背景',
    active: '按 {key} 切换字幕背景深浅，也能自定义不透明度和切换顺序。',
    setup: '在“字幕”中设置快捷键，自定义背景的不透明度和切换顺序。',
  },
  ja: {
    title: '字幕の背景をカスタマイズ',
    active: '{key} で字幕の背景の濃さを切り替えます。不透明度と順番も変更できます。',
    setup: '「字幕」でショートカットを設定し、背景の不透明度と切り替える順番を選べます。',
  },
  ko: {
    title: '자막 배경 맞춤 설정',
    active: '{key} 키로 자막 배경의 불투명도를 바꾸세요. 값과 전환 순서도 설정할 수 있습니다.',
    setup: '자막 설정에서 단축키를 지정하고 배경 불투명도 값과 전환 순서를 선택하세요.',
  },
  es: {
    title: 'Personaliza el fondo de los subtítulos',
    active: 'Pulsa {key} para cambiar la opacidad del fondo. Elige los niveles y su orden.',
    setup: 'En Subtítulos, asigna un atajo y elige los niveles de opacidad del fondo y su orden.',
  },
  'pt-BR': {
    title: 'Personalize o fundo das legendas',
    active: 'Pressione {key} para mudar a opacidade do fundo. Escolha os níveis e a ordem.',
    setup: 'Em Legendas, defina um atalho e escolha os níveis de opacidade do fundo e a ordem de alternância.',
  },
  fr: {
    title: 'Personnalisez le fond des sous-titres',
    active: 'Appuyez sur {key} pour changer l’opacité du fond. Réglez les niveaux et leur ordre.',
    setup: 'Dans Sous-titres, définissez un raccourci et choisissez les niveaux d’opacité du fond et leur ordre.',
  },
  de: {
    title: 'Untertitelhintergrund anpassen',
    active: 'Mit {key} änderst du die Deckkraft des Hintergrunds. Stufen und Reihenfolge sind anpassbar.',
    setup: 'Lege unter „Untertitel“ ein Tastenkürzel, die Deckkraftstufen des Hintergrunds und ihre Reihenfolge fest.',
  },
  id: {
    title: 'Sesuaikan latar subtitel',
    active: 'Tekan {key} untuk mengubah opasitas latar. Atur tingkat dan urutannya.',
    setup: 'Di Subtitel, atur pintasan dan pilih tingkat opasitas latar beserta urutannya.',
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
