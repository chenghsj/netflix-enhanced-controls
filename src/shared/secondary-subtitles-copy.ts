import type { Locale } from './shortcut-types'

type Copy = {
  title: string
  description: string
  label: string
  settings: string
  languageLabel: string
  sizeLabel: string
  backgroundLabel: string
  languageNotSet: string
  size: string
  sizeHelp: string
  backgroundOpacity: string
  backgroundOpacityHelp: string
  off: string
  loading: string
  noTracks: string
  unavailable: string
  enablePrimary: string
  duplicate: string
  permission: string
  failed: string
  retry: string
}

export const SECONDARY_SUBTITLES_COPY: Record<Locale, Copy> = {
  en: {
    title: 'Dual subtitles',
    description: 'Choose a secondary language here and turn on primary subtitles in Netflix. The second language appears when the title offers it.',
    label: 'Secondary subtitle', off: 'Off', loading: 'Loading subtitles…',
    settings: 'Secondary subtitle', languageNotSet: 'Not set', size: 'Secondary subtitle size',
    languageLabel: 'Language', sizeLabel: 'Size', backgroundLabel: 'Background',
    sizeHelp: 'Choose 50–300% of the primary subtitle size. At 100%, both are the same size.',
    backgroundOpacity: 'Secondary subtitle background opacity',
    backgroundOpacityHelp: 'Set the black background from 0% (transparent) to 100% (solid).',
    noTracks: 'No other subtitle language is available for this title.',
    unavailable: 'This language is unavailable for this title.',
    enablePrimary: 'Turn on a Netflix subtitle to display both languages.',
    duplicate: 'Choose a language different from the Netflix subtitle.',
    permission: 'Allow Netflix subtitle website access to display the second language.',
    failed: 'Could not load subtitles. Try again after the video starts.', retry: 'Retry',
  },
  'zh-TW': {
    title: '雙語字幕',
    description: '在這裡選擇副字幕語言，並在 Netflix 開啟主字幕。影片有提供所選語言時，就會顯示雙語字幕。',
    label: '副字幕語言', off: '關閉', loading: '正在載入字幕…',
    settings: '副字幕', languageNotSet: '未設定', size: '副字幕相對大小',
    languageLabel: '語言', sizeLabel: '大小', backgroundLabel: '背景',
    sizeHelp: '可設為主字幕大小的 50–300%。100% 代表兩者大小相同。',
    backgroundOpacity: '副字幕背景不透明度',
    backgroundOpacityHelp: '調整黑色背景的不透明度。0% 為全透明，100% 為純黑。',
    noTracks: '這部影片沒有其他可用的字幕語言。',
    unavailable: '這部影片沒有提供所選的副字幕語言。',
    enablePrimary: '請開啟 Netflix 主字幕，即可顯示雙語字幕。',
    duplicate: '請選擇與 Netflix 主字幕不同的語言。',
    permission: '請允許存取 Netflix 字幕網站，以顯示副字幕。',
    failed: '無法載入字幕。請開始播放影片後重試。', retry: '重試',
  },
  'zh-CN': {
    title: '双语字幕',
    description: '在这里选择第二字幕语言，并在 Netflix 开启主字幕。影片提供所选语言时，就会显示双语字幕。',
    label: '第二字幕语言', off: '关闭', loading: '正在加载字幕…',
    settings: '第二字幕', languageNotSet: '未设置', size: '第二字幕相对大小',
    languageLabel: '语言', sizeLabel: '大小', backgroundLabel: '背景',
    sizeHelp: '可设为主字幕大小的 50–300%。100% 表示两者大小相同。',
    backgroundOpacity: '第二字幕背景不透明度',
    backgroundOpacityHelp: '调整黑色背景的不透明度。0% 为全透明，100% 为纯黑。',
    noTracks: '这部影片没有其他可用的字幕语言。',
    unavailable: '这部影片没有提供所选的第二字幕语言。',
    enablePrimary: '请开启 Netflix 主字幕，即可显示双语字幕。',
    duplicate: '请选择与 Netflix 主字幕不同的语言。',
    permission: '请允许访问 Netflix 字幕网站，以显示第二字幕。',
    failed: '无法加载字幕。请开始播放影片后重试。', retry: '重试',
  },
  ja: {
    title: '二言語字幕',
    description: 'ここで第2字幕の言語を選び、Netflix で字幕をオンにしてください。作品が選んだ言語に対応している場合に、2つの字幕を表示します。',
    label: '第2字幕の言語', off: 'オフ', loading: '字幕を読み込み中…',
    settings: '第2字幕', languageNotSet: '未設定', size: '第2字幕の文字サイズ',
    languageLabel: '言語', sizeLabel: '文字サイズ', backgroundLabel: '背景',
    sizeHelp: 'メイン字幕の文字サイズに対して50〜300%に設定できます。100%で同じサイズになります。',
    backgroundOpacity: '第2字幕の背景の不透明度',
    backgroundOpacityHelp: '黒い背景の不透明度を設定します。0%で透明、100%で完全な黒になります。',
    noTracks: 'この作品では他の字幕言語を利用できません。',
    unavailable: 'この作品では選択した言語の字幕を利用できません。',
    enablePrimary: 'Netflix の字幕をオンにすると、2つの言語を表示できます。',
    duplicate: 'Netflix の字幕とは異なる言語を選択してください。',
    permission: '第2字幕を表示するには Netflix の字幕サイトへのアクセスを許可してください。',
    failed: '字幕を読み込めませんでした。再生してからもう一度お試しください。', retry: '再試行',
  },
  ko: {
    title: '이중 자막',
    description: '여기서 보조 자막 언어를 고르고 Netflix에서 기본 자막을 켜세요. 작품에서 선택한 언어를 제공할 때 이중 자막이 표시됩니다.',
    label: '보조 자막 언어', off: '끄기', loading: '자막을 불러오는 중…',
    settings: '보조 자막', languageNotSet: '미설정', size: '보조 자막 크기',
    languageLabel: '언어', sizeLabel: '크기', backgroundLabel: '배경',
    sizeHelp: '기본 자막 크기의 50–300%로 설정할 수 있습니다. 100%이면 두 자막의 크기가 같습니다.',
    backgroundOpacity: '보조 자막 배경 불투명도',
    backgroundOpacityHelp: '검은색 배경의 불투명도를 조절합니다. 0%는 투명, 100%는 완전히 검은색입니다.',
    noTracks: '이 작품에서 사용할 수 있는 다른 자막 언어가 없습니다.',
    unavailable: '이 작품에는 선택한 보조 자막 언어가 없습니다.',
    enablePrimary: '두 언어를 표시하려면 Netflix 자막을 켜 주세요.',
    duplicate: 'Netflix 자막과 다른 언어를 선택해 주세요.',
    permission: '보조 자막을 표시하려면 Netflix 자막 사이트에 대한 접근을 허용해 주세요.',
    failed: '자막을 불러올 수 없습니다. 재생을 시작한 후 다시 시도해 주세요.', retry: '다시 시도',
  },
  es: {
    title: 'Subtítulos bilingües',
    description: 'Elige aquí un idioma secundario y activa los subtítulos en Netflix. El segundo idioma aparece cuando el título lo ofrece.',
    label: 'Subtítulo secundario', off: 'Desactivado', loading: 'Cargando subtítulos…',
    settings: 'Subtítulo secundario', languageNotSet: 'Sin configurar', size: 'Tamaño del subtítulo secundario',
    languageLabel: 'Idioma', sizeLabel: 'Tamaño', backgroundLabel: 'Fondo',
    sizeHelp: 'Elige entre el 50 y el 300% del tamaño del subtítulo principal. Al 100%, ambos tienen el mismo tamaño.',
    backgroundOpacity: 'Opacidad del fondo del subtítulo secundario',
    backgroundOpacityHelp: 'Ajusta la opacidad del fondo negro del 0% (transparente) al 100% (opaco).',
    noTracks: 'Este título no ofrece subtítulos en otro idioma.',
    unavailable: 'El idioma elegido no está disponible para este título.',
    enablePrimary: 'Activa los subtítulos de Netflix para ver los dos idiomas.',
    duplicate: 'Elige un idioma distinto del subtítulo de Netflix.',
    permission: 'Permite el acceso al sitio de subtítulos de Netflix para mostrar el segundo idioma.',
    failed: 'No se pudieron cargar los subtítulos. Inicia el video y vuelve a intentarlo.', retry: 'Reintentar',
  },
  'pt-BR': {
    title: 'Legendas bilíngues',
    description: 'Escolha aqui um idioma secundário e ative as legendas na Netflix. O segundo idioma aparece quando o título o oferece.',
    label: 'Legenda secundária', off: 'Desativada', loading: 'Carregando legendas…',
    settings: 'Legenda secundária', languageNotSet: 'Não definida', size: 'Tamanho da legenda secundária',
    languageLabel: 'Idioma', sizeLabel: 'Tamanho', backgroundLabel: 'Fundo',
    sizeHelp: 'Escolha de 50 a 300% do tamanho da legenda principal. Em 100%, as duas têm o mesmo tamanho.',
    backgroundOpacity: 'Opacidade do fundo da legenda secundária',
    backgroundOpacityHelp: 'Ajuste a opacidade do fundo preto de 0% (transparente) a 100% (opaco).',
    noTracks: 'Este título não oferece legendas em outro idioma.',
    unavailable: 'O idioma escolhido não está disponível para este título.',
    enablePrimary: 'Ative as legendas da Netflix para exibir os dois idiomas.',
    duplicate: 'Escolha um idioma diferente da legenda da Netflix.',
    permission: 'Permita o acesso ao site de legendas da Netflix para exibir o segundo idioma.',
    failed: 'Não foi possível carregar as legendas. Inicie o vídeo e tente novamente.', retry: 'Tentar novamente',
  },
  fr: {
    title: 'Sous-titres bilingues',
    description: 'Choisissez ici une seconde langue et activez les sous-titres dans Netflix. La seconde langue s’affiche lorsque le titre la propose.',
    label: 'Sous-titres secondaires', off: 'Désactivés', loading: 'Chargement des sous-titres…',
    settings: 'Sous-titres secondaires', languageNotSet: 'Non définie', size: 'Taille des sous-titres secondaires',
    languageLabel: 'Langue', sizeLabel: 'Taille', backgroundLabel: 'Fond',
    sizeHelp: 'Choisissez une taille de 50 à 300 % de celle des sous-titres principaux. À 100 %, les deux ont la même taille.',
    backgroundOpacity: 'Opacité du fond des sous-titres secondaires',
    backgroundOpacityHelp: 'Réglez l’opacité du fond noir de 0 % (transparent) à 100 % (opaque).',
    noTracks: 'Aucune autre langue de sous-titres n’est disponible pour ce titre.',
    unavailable: 'La langue choisie n’est pas disponible pour ce titre.',
    enablePrimary: 'Activez les sous-titres de Netflix pour afficher les deux langues.',
    duplicate: 'Choisissez une langue différente de celle des sous-titres de Netflix.',
    permission: 'Autorisez l’accès au site des sous-titres de Netflix pour afficher la seconde langue.',
    failed: 'Impossible de charger les sous-titres. Lancez la lecture et réessayez.', retry: 'Réessayer',
  },
  de: {
    title: 'Zweisprachige Untertitel',
    description: 'Wähle hier eine zweite Sprache und aktiviere die Untertitel in Netflix. Die zweite Sprache erscheint, wenn sie für den Titel verfügbar ist.',
    label: 'Zweiter Untertitel', off: 'Aus', loading: 'Untertitel werden geladen…',
    settings: 'Zweiter Untertitel', languageNotSet: 'Nicht festgelegt', size: 'Größe des zweiten Untertitels',
    languageLabel: 'Sprache', sizeLabel: 'Größe', backgroundLabel: 'Hintergrund',
    sizeHelp: 'Wähle 50–300 % der Größe des Hauptuntertitels. Bei 100 % sind beide gleich groß.',
    backgroundOpacity: 'Deckkraft des Hintergrunds des zweiten Untertitels',
    backgroundOpacityHelp: 'Stelle die Deckkraft des schwarzen Hintergrunds zwischen 0 % (transparent) und 100 % (deckend) ein.',
    noTracks: 'Für diesen Titel sind keine weiteren Untertitelsprachen verfügbar.',
    unavailable: 'Die gewählte Sprache ist für diesen Titel nicht verfügbar.',
    enablePrimary: 'Aktiviere die Netflix-Untertitel, um beide Sprachen anzuzeigen.',
    duplicate: 'Wähle eine andere Sprache als die der Netflix-Untertitel.',
    permission: 'Erlaube den Zugriff auf die Netflix-Untertitelseite, um die zweite Sprache anzuzeigen.',
    failed: 'Untertitel konnten nicht geladen werden. Starte das Video und versuche es erneut.', retry: 'Erneut versuchen',
  },
  id: {
    title: 'Subtitel dwibahasa',
    description: 'Pilih bahasa kedua di sini dan aktifkan subtitel di Netflix. Bahasa kedua ditampilkan jika tersedia untuk judul tersebut.',
    label: 'Subtitel kedua', off: 'Nonaktif', loading: 'Memuat subtitel…',
    settings: 'Subtitel kedua', languageNotSet: 'Belum ditetapkan', size: 'Ukuran subtitel kedua',
    languageLabel: 'Bahasa', sizeLabel: 'Ukuran', backgroundLabel: 'Latar',
    sizeHelp: 'Pilih 50–300% dari ukuran subtitel utama. Pada 100%, keduanya berukuran sama.',
    backgroundOpacity: 'Opasitas latar subtitel kedua',
    backgroundOpacityHelp: 'Atur opasitas latar hitam dari 0% (transparan) hingga 100% (legap).',
    noTracks: 'Tidak ada bahasa subtitel lain untuk judul ini.',
    unavailable: 'Bahasa yang dipilih tidak tersedia untuk judul ini.',
    enablePrimary: 'Aktifkan subtitel Netflix untuk menampilkan kedua bahasa.',
    duplicate: 'Pilih bahasa yang berbeda dari subtitel Netflix.',
    permission: 'Izinkan akses ke situs subtitel Netflix untuk menampilkan bahasa kedua.',
    failed: 'Subtitel tidak dapat dimuat. Putar video lalu coba lagi.', retry: 'Coba lagi',
  },
}
