import type { Locale } from './shortcut-types'

export const SUBTITLE_BACKGROUND_COPY = {
  en: {
    edit: 'Subtitle background shortcut',
    range: 'Choose 2–{count} different values from 0–100%. 0% adds no background and 100% is solid black.',
    opacity: 'Opacity', add: 'Add background', invalid: 'Use different whole percentages from 0 to 100.',
  },
  'zh-TW': {
    edit: '字幕背景快捷鍵',
    range: '可設定 2–{count} 種不透明度。0% 不加背景，100% 為全黑。',
    opacity: '不透明度', add: '新增背景', invalid: '請輸入 0–100 的整數，不透明度不可重複。',
  },
  'zh-CN': {
    edit: '字幕背景快捷键',
    range: '可设置 2–{count} 种不透明度。0% 不加背景，100% 为纯黑。',
    opacity: '不透明度', add: '添加背景', invalid: '请输入 0–100 的整数，不透明度不可重复。',
  },
  ja: {
    edit: '字幕の背景のショートカット',
    range: '0〜100%の異なる値を2〜{count}個設定できます。0%は背景なし、100%は黒です。',
    opacity: '不透明度', add: '背景を追加', invalid: '0〜100の重複しない整数を入力してください。',
  },
  ko: {
    edit: '자막 배경 단축키',
    range: '0–100% 범위에서 서로 다른 값을 2–{count}개 설정할 수 있습니다. 0%는 배경 없음, 100%는 검은색입니다.',
    opacity: '불투명도', add: '배경 추가', invalid: '0–100 사이의 서로 다른 정수를 입력하세요.',
  },
  es: {
    edit: 'Atajo de fondo de subtítulos',
    range: 'Elige de 2 a {count} valores distintos entre 0 y 100 %. El 0 % no añade fondo y el 100 % es negro opaco.',
    opacity: 'Opacidad', add: 'Agregar fondo', invalid: 'Usa porcentajes enteros distintos entre 0 y 100.',
  },
  'pt-BR': {
    edit: 'Atalho de fundo das legendas',
    range: 'Escolha de 2 a {count} valores diferentes de 0 a 100%. 0% não adiciona fundo e 100% é preto opaco.',
    opacity: 'Opacidade', add: 'Adicionar fundo', invalid: 'Use porcentagens inteiras e diferentes de 0 a 100.',
  },
  fr: {
    edit: 'Raccourci d’arrière-plan des sous-titres',
    range: 'Choisissez 2 à {count} valeurs distinctes entre 0 et 100 %. À 0 %, aucun fond n’est ajouté. À 100 %, le fond est noir opaque.',
    opacity: 'Opacité', add: 'Ajouter un fond', invalid: 'Saisissez des pourcentages entiers distincts de 0 à 100.',
  },
  de: {
    edit: 'Tastenkürzel für den Untertitelhintergrund',
    range: 'Wähle 2 bis {count} verschiedene Werte von 0 bis 100 %. 0 % fügt keinen Hintergrund hinzu, 100 % ergibt deckendes Schwarz.',
    opacity: 'Deckkraft', add: 'Hintergrund hinzufügen', invalid: 'Gib unterschiedliche ganze Zahlen von 0 bis 100 ein.',
  },
  id: {
    edit: 'Pintasan latar subtitel',
    range: 'Pilih 2–{count} nilai berbeda antara 0–100%. 0% tanpa latar tambahan dan 100% hitam pekat.',
    opacity: 'Opasitas', add: 'Tambah latar', invalid: 'Gunakan bilangan bulat yang berbeda antara 0 dan 100.',
  },
} satisfies Record<Locale, {
  edit: string; range: string; opacity: string; add: string; invalid: string
}>
