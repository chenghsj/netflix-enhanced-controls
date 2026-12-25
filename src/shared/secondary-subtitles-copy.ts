import { PLAYBACK_COPY } from './playback-copy'
import type { Locale } from './shortcut-types'

type Copy = {
  title: string
  chooseLanguage: string
  show: string
  shortcutLabel: string
  description: string
  label: string
  settings: string
  languageLabel: string
  sizeLabel: string
  positionLabel: string
  above: string
  below: string
  backgroundLabel: string
  size: string
  sizeHelp: string
  backgroundOpacity: string
  backgroundOpacityHelp: string
  off: string
  loading: string
  noTracks: string
  catalogFallback: string
  unavailable: string
  enablePrimary: string
  duplicate: string
  permission: string
  failed: string
  retry: string
}

export const SECONDARY_SUBTITLES_COPY: Record<Locale, Copy> = {
  en: {
    ...PLAYBACK_COPY.en.secondarySubtitles,
    chooseLanguage: 'Choose secondary language', show: 'Show secondary subtitles',
    shortcutLabel: 'Dual subtitle shortcut',
    description: 'Choose a secondary language here. To see both languages, turn on dual subtitles in Options or the toolbar popup and primary subtitles in Netflix.',
    label: 'Secondary subtitle', loading: 'Loading subtitles…',
    settings: 'Secondary subtitle', size: 'Secondary subtitle size',
    languageLabel: 'Secondary subtitle language', sizeLabel: 'Size', backgroundLabel: 'Background',
    positionLabel: 'Position', above: 'Above primary subtitles', below: 'Below primary subtitles',
    sizeHelp: 'Choose 50–300% of the primary subtitle size. At 100%, both are the same size.',
    backgroundOpacity: 'Secondary subtitle background opacity',
    backgroundOpacityHelp: 'Set the black background from 0% (transparent) to 100% (solid).',
    noTracks: 'No other subtitle language is available for this title.',
    catalogFallback: 'Could not load this title’s languages. You can still choose a preferred language.',
    unavailable: 'This language is unavailable for this title.',
    enablePrimary: 'Turn on a Netflix subtitle to display both languages.',
    duplicate: 'Choose a language different from the Netflix subtitle.',
    failed: 'Could not load subtitles. Try again after the video starts.', retry: 'Retry',
  },
  'zh-TW': {
    ...PLAYBACK_COPY['zh-TW'].secondarySubtitles,
    chooseLanguage: '選擇副字幕語言', show: '顯示副字幕',
    shortcutLabel: '切換雙語字幕的快捷鍵',
    description: '在這裡設定副字幕語言。要顯示兩種語言，請在完整設定或彈出視窗開啟雙語字幕，並在 Netflix 開啟主字幕。',
    label: '副字幕語言', loading: '正在載入字幕…',
    settings: '副字幕', size: '副字幕相對大小',
    languageLabel: '副字幕語言', sizeLabel: '大小', backgroundLabel: '背景',
    positionLabel: '位置', above: '主字幕上方', below: '主字幕下方',
    sizeHelp: '可設為主字幕大小的 50–300%。100% 代表兩者大小相同。',
    backgroundOpacity: '副字幕背景不透明度',
    backgroundOpacityHelp: '調整黑色背景的不透明度。0% 為全透明，100% 為純黑。',
    noTracks: '這部影片沒有其他可用的字幕語言。',
    catalogFallback: '無法取得這部影片的字幕清單。你仍可預選副字幕語言。',
    unavailable: '這部影片沒有提供所選的副字幕語言。',
    enablePrimary: '請開啟 Netflix 主字幕，即可顯示雙語字幕。',
    duplicate: '請選擇與 Netflix 主字幕不同的語言。',
    failed: '無法載入字幕。請開始播放影片後重試。', retry: '重試',
  },
  'zh-CN': {
    ...PLAYBACK_COPY['zh-CN'].secondarySubtitles,
    chooseLanguage: '选择副字幕语言', show: '显示副字幕',
    shortcutLabel: '切换双语字幕的快捷键',
    description: '在这里设置第二字幕语言。要显示两种语言，请在完整设置或弹出窗口中开启双语字幕，并在 Netflix 开启主字幕。',
    label: '第二字幕语言', loading: '正在加载字幕…',
    settings: '第二字幕', size: '第二字幕相对大小',
    languageLabel: '第二字幕语言', sizeLabel: '大小', backgroundLabel: '背景',
    positionLabel: '位置', above: '主字幕上方', below: '主字幕下方',
    sizeHelp: '可设为主字幕大小的 50–300%。100% 表示两者大小相同。',
    backgroundOpacity: '第二字幕背景不透明度',
    backgroundOpacityHelp: '调整黑色背景的不透明度。0% 为全透明，100% 为纯黑。',
    noTracks: '这部影片没有其他可用的字幕语言。',
    catalogFallback: '无法获取这部影片的字幕列表。你仍可预选第二字幕语言。',
    unavailable: '这部影片没有提供所选的第二字幕语言。',
    enablePrimary: '请开启 Netflix 主字幕，即可显示双语字幕。',
    duplicate: '请选择与 Netflix 主字幕不同的语言。',
    failed: '无法加载字幕。请开始播放影片后重试。', retry: '重试',
  },
  ja: {
    ...PLAYBACK_COPY.ja.secondarySubtitles,
    chooseLanguage: '第2字幕の言語を選択', show: '第2字幕を表示',
    shortcutLabel: '二言語字幕の切り替えキー',
    description: 'ここで第2字幕の言語を選びます。両方の言語を表示するには、設定画面またはポップアップで二言語字幕を、Netflix でメイン字幕をオンにしてください。',
    label: '第2字幕の言語', loading: '字幕を読み込み中…',
    settings: '第2字幕', size: '第2字幕の文字サイズ',
    languageLabel: '第2字幕の言語', sizeLabel: '文字サイズ', backgroundLabel: '背景',
    positionLabel: '位置', above: '主字幕の上', below: '主字幕の下',
    sizeHelp: 'メイン字幕の文字サイズに対して50〜300%に設定できます。100%で同じサイズになります。',
    backgroundOpacity: '第2字幕の背景の不透明度',
    backgroundOpacityHelp: '黒い背景の不透明度を設定します。0%で透明、100%で完全な黒になります。',
    noTracks: 'この作品では他の字幕言語を利用できません。',
    catalogFallback: 'この作品の字幕言語を取得できませんでした。希望する言語は選択できます。',
    unavailable: 'この作品では選択した言語の字幕を利用できません。',
    enablePrimary: 'Netflix の字幕をオンにすると、2つの言語を表示できます。',
    duplicate: 'Netflix の字幕とは異なる言語を選択してください。',
    failed: '字幕を読み込めませんでした。再生してからもう一度お試しください。', retry: '再試行',
  },
  ko: {
    ...PLAYBACK_COPY.ko.secondarySubtitles,
    chooseLanguage: '보조 자막 언어 선택', show: '보조 자막 표시',
    shortcutLabel: '이중 자막 전환 단축키',
    description: '여기서 보조 자막 언어를 선택하세요. 두 언어를 함께 보려면 설정 또는 팝업에서 이중 자막을 켜고 Netflix에서 기본 자막을 켜세요.',
    label: '보조 자막 언어', loading: '자막을 불러오는 중…',
    settings: '보조 자막', size: '보조 자막 크기',
    languageLabel: '보조 자막 언어', sizeLabel: '크기', backgroundLabel: '배경',
    positionLabel: '위치', above: '기본 자막 위', below: '기본 자막 아래',
    sizeHelp: '기본 자막 크기의 50–300%로 설정할 수 있습니다. 100%이면 두 자막의 크기가 같습니다.',
    backgroundOpacity: '보조 자막 배경 불투명도',
    backgroundOpacityHelp: '검은색 배경의 불투명도를 조절합니다. 0%는 투명, 100%는 완전히 검은색입니다.',
    noTracks: '이 작품에서 사용할 수 있는 다른 자막 언어가 없습니다.',
    catalogFallback: '이 작품의 자막 언어를 불러올 수 없습니다. 원하는 언어를 미리 선택할 수 있습니다.',
    unavailable: '이 작품에는 선택한 보조 자막 언어가 없습니다.',
    enablePrimary: '두 언어를 표시하려면 Netflix 자막을 켜 주세요.',
    duplicate: 'Netflix 자막과 다른 언어를 선택해 주세요.',
    failed: '자막을 불러올 수 없습니다. 재생을 시작한 후 다시 시도해 주세요.', retry: '다시 시도',
  },
  es: {
    ...PLAYBACK_COPY.es.secondarySubtitles,
    chooseLanguage: 'Elegir segundo idioma', show: 'Mostrar subtítulos secundarios',
    shortcutLabel: 'Atajo para subtítulos bilingües',
    description: 'Elige aquí el idioma secundario. Para ver ambos idiomas, activa los subtítulos bilingües en las opciones o en la ventana emergente de la extensión y los principales en Netflix.',
    label: 'Subtítulo secundario', loading: 'Cargando subtítulos…',
    settings: 'Subtítulo secundario', size: 'Tamaño del subtítulo secundario',
    languageLabel: 'Idioma del subtítulo secundario', sizeLabel: 'Tamaño', backgroundLabel: 'Fondo',
    positionLabel: 'Posición', above: 'Encima del subtítulo principal', below: 'Debajo del subtítulo principal',
    sizeHelp: 'Elige entre el 50 y el 300% del tamaño del subtítulo principal. Al 100%, ambos tienen el mismo tamaño.',
    backgroundOpacity: 'Opacidad del fondo del subtítulo secundario',
    backgroundOpacityHelp: 'Ajusta la opacidad del fondo negro del 0% (transparente) al 100% (opaco).',
    noTracks: 'Este título no ofrece subtítulos en otro idioma.',
    catalogFallback: 'No se pudieron cargar los idiomas de este título. Puedes elegir tu idioma preferido.',
    unavailable: 'El idioma elegido no está disponible para este título.',
    enablePrimary: 'Activa los subtítulos de Netflix para ver los dos idiomas.',
    duplicate: 'Elige un idioma distinto del subtítulo de Netflix.',
    failed: 'No se pudieron cargar los subtítulos. Inicia el video y vuelve a intentarlo.', retry: 'Reintentar',
  },
  'pt-BR': {
    ...PLAYBACK_COPY['pt-BR'].secondarySubtitles,
    chooseLanguage: 'Escolher segundo idioma', show: 'Mostrar legenda secundária',
    shortcutLabel: 'Atalho para legendas bilíngues',
    description: 'Escolha aqui o idioma secundário. Para ver os dois idiomas, ative as legendas bilíngues nas opções ou no pop-up da extensão e as legendas principais na Netflix.',
    label: 'Legenda secundária', loading: 'Carregando legendas…',
    settings: 'Legenda secundária', size: 'Tamanho da legenda secundária',
    languageLabel: 'Idioma da legenda secundária', sizeLabel: 'Tamanho', backgroundLabel: 'Fundo',
    positionLabel: 'Posição', above: 'Acima da legenda principal', below: 'Abaixo da legenda principal',
    sizeHelp: 'Escolha de 50 a 300% do tamanho da legenda principal. Em 100%, as duas têm o mesmo tamanho.',
    backgroundOpacity: 'Opacidade do fundo da legenda secundária',
    backgroundOpacityHelp: 'Ajuste a opacidade do fundo preto de 0% (transparente) a 100% (opaco).',
    noTracks: 'Este título não oferece legendas em outro idioma.',
    catalogFallback: 'Não foi possível carregar os idiomas deste título. Você ainda pode escolher seu idioma preferido.',
    unavailable: 'O idioma escolhido não está disponível para este título.',
    enablePrimary: 'Ative as legendas da Netflix para exibir os dois idiomas.',
    duplicate: 'Escolha um idioma diferente da legenda da Netflix.',
    failed: 'Não foi possível carregar as legendas. Inicie o vídeo e tente novamente.', retry: 'Tentar novamente',
  },
  fr: {
    ...PLAYBACK_COPY.fr.secondarySubtitles,
    chooseLanguage: 'Choisir la deuxième langue', show: 'Afficher les sous-titres secondaires',
    shortcutLabel: 'Raccourci des sous-titres bilingues',
    description: 'Choisissez ici la seconde langue. Pour afficher les deux langues, activez les sous-titres bilingues dans les options ou le menu de l’extension et les sous-titres principaux sur Netflix.',
    label: 'Sous-titres secondaires', loading: 'Chargement des sous-titres…',
    settings: 'Sous-titres secondaires', size: 'Taille des sous-titres secondaires',
    languageLabel: 'Langue des sous-titres secondaires', sizeLabel: 'Taille', backgroundLabel: 'Fond',
    positionLabel: 'Position', above: 'Au-dessus des sous-titres principaux', below: 'Sous les sous-titres principaux',
    sizeHelp: 'Choisissez une taille de 50 à 300 % de celle des sous-titres principaux. À 100 %, les deux ont la même taille.',
    backgroundOpacity: 'Opacité du fond des sous-titres secondaires',
    backgroundOpacityHelp: 'Réglez l’opacité du fond noir de 0 % (transparent) à 100 % (opaque).',
    noTracks: 'Aucune autre langue de sous-titres n’est disponible pour ce titre.',
    catalogFallback: 'Impossible de charger les langues de ce titre. Vous pouvez choisir votre langue préférée.',
    unavailable: 'La langue choisie n’est pas disponible pour ce titre.',
    enablePrimary: 'Activez les sous-titres de Netflix pour afficher les deux langues.',
    duplicate: 'Choisissez une langue différente de celle des sous-titres de Netflix.',
    failed: 'Impossible de charger les sous-titres. Lancez la lecture et réessayez.', retry: 'Réessayer',
  },
  de: {
    ...PLAYBACK_COPY.de.secondarySubtitles,
    chooseLanguage: 'Zweite Sprache wählen', show: 'Zweite Untertitel anzeigen',
    shortcutLabel: 'Tastenkürzel für zweisprachige Untertitel',
    description: 'Wähle hier die zweite Sprache. Aktiviere die zweisprachigen Untertitel in den Einstellungen oder im Erweiterungsmenü und die Hauptuntertitel auf Netflix, um beide Sprachen zu sehen.',
    label: 'Zweiter Untertitel', loading: 'Untertitel werden geladen…',
    settings: 'Zweiter Untertitel', size: 'Größe des zweiten Untertitels',
    languageLabel: 'Sprache der zweiten Untertitel', sizeLabel: 'Größe', backgroundLabel: 'Hintergrund',
    positionLabel: 'Position', above: 'Über dem Hauptuntertitel', below: 'Unter dem Hauptuntertitel',
    sizeHelp: 'Wähle 50–300 % der Größe des Hauptuntertitels. Bei 100 % sind beide gleich groß.',
    backgroundOpacity: 'Deckkraft des Hintergrunds des zweiten Untertitels',
    backgroundOpacityHelp: 'Stelle die Deckkraft des schwarzen Hintergrunds zwischen 0 % (transparent) und 100 % (deckend) ein.',
    noTracks: 'Für diesen Titel sind keine weiteren Untertitelsprachen verfügbar.',
    catalogFallback: 'Die Untertitelsprachen für diesen Titel konnten nicht geladen werden. Du kannst deine bevorzugte Sprache trotzdem auswählen.',
    unavailable: 'Die gewählte Sprache ist für diesen Titel nicht verfügbar.',
    enablePrimary: 'Aktiviere die Netflix-Untertitel, um beide Sprachen anzuzeigen.',
    duplicate: 'Wähle eine andere Sprache als die der Netflix-Untertitel.',
    failed: 'Untertitel konnten nicht geladen werden. Starte das Video und versuche es erneut.', retry: 'Erneut versuchen',
  },
  id: {
    ...PLAYBACK_COPY.id.secondarySubtitles,
    chooseLanguage: 'Pilih bahasa kedua', show: 'Tampilkan subtitel kedua',
    shortcutLabel: 'Pintasan subtitel dwibahasa',
    description: 'Pilih bahasa kedua di sini. Untuk melihat kedua bahasa, aktifkan subtitel dwibahasa di pengaturan atau pop-up ekstensi dan subtitel utama di Netflix.',
    label: 'Subtitel kedua', loading: 'Memuat subtitel…',
    settings: 'Subtitel kedua', size: 'Ukuran subtitel kedua',
    languageLabel: 'Bahasa subtitel kedua', sizeLabel: 'Ukuran', backgroundLabel: 'Latar',
    positionLabel: 'Posisi', above: 'Di atas subtitel utama', below: 'Di bawah subtitel utama',
    sizeHelp: 'Pilih 50–300% dari ukuran subtitel utama. Pada 100%, keduanya berukuran sama.',
    backgroundOpacity: 'Opasitas latar subtitel kedua',
    backgroundOpacityHelp: 'Atur opasitas latar hitam dari 0% (transparan) hingga 100% (legap).',
    noTracks: 'Tidak ada bahasa subtitel lain untuk judul ini.',
    catalogFallback: 'Daftar bahasa subtitel untuk judul ini tidak dapat dimuat. Anda tetap dapat memilih bahasa yang diinginkan.',
    unavailable: 'Bahasa yang dipilih tidak tersedia untuk judul ini.',
    enablePrimary: 'Aktifkan subtitel Netflix untuk menampilkan kedua bahasa.',
    duplicate: 'Pilih bahasa yang berbeda dari subtitel Netflix.',
    failed: 'Subtitel tidak dapat dimuat. Putar video lalu coba lagi.', retry: 'Coba lagi',
  },
}
