import type { Locale } from '@/shared/shortcut-types'

// Releases with a one-line summary, on either side of the v0.8.0 feature entry.
export const FIX_RELEASES = ['0.8.2', '0.8.1'] as const
export const PREVIOUS_RELEASES = ['0.7.5', '0.7.4', '0.7.3', '0.7.2'] as const

type WhatsNewCopy = {
  title: string
  history: string
  search: string
  empty: string
  releases: Record<typeof FIX_RELEASES[number] | typeof PREVIOUS_RELEASES[number], string>
}

export const WHATS_NEW_COPY = {
  en: {
    title: 'What’s new', history: 'Full changelog', search: 'Search updates or versions…', empty: 'No matching updates.',
    releases: {
      '0.8.2': 'Settings keep saving after you hold an arrow key to adjust the secondary subtitle’s size or background. Holding the subtitle shortcut now switches subtitles only once.',
      '0.8.1': 'Skip intro and the previous and next episode shortcuts now work while the player controls are hidden.',
      '0.7.5': 'Start typing as soon as the popup opens. Your search stays in place even if you need to retry loading settings.',
      '0.7.4': 'Turning off subtitles now cancels any jump that’s still waiting for subtitles to load.',
      '0.7.3': 'Each press of Previous or Next moves one subtitle at a time, even when you press quickly.',
      '0.7.2': 'Change the language, theme and playback preferences directly in the toolbar popup.',
    },
  },
  'zh-TW': {
    title: '最新動態', history: '完整更新紀錄', search: '搜尋更新內容或版本…', empty: '找不到符合的更新。',
    releases: {
      '0.8.2': '按住方向鍵調整副字幕的大小或背景後，設定仍可正常儲存。按住字幕快捷鍵時，字幕只會切換一次。',
      '0.8.1': '播放器控制列隱藏時，也能用快捷鍵略過片頭或切換上一集、下一集。',
      '0.7.5': '打開工具列選單就能開始搜尋。即使需要重新載入設定，也會保留已輸入的文字。',
      '0.7.4': '字幕還在載入時，如果關閉字幕，就會取消等待中的跳轉。',
      '0.7.3': '快速連按上一句或下一句時，每按一次都會跳轉一句。',
      '0.7.2': '現在可以直接從工具列選單調整語言、主題和播放偏好。',
    },
  },
  'zh-CN': {
    title: '最新动态', history: '完整更新记录', search: '搜索更新内容或版本…', empty: '没有匹配的更新。',
    releases: {
      '0.8.2': '按住方向键调整第二字幕的大小或背景后，设置仍可正常保存。按住字幕快捷键时，字幕只会切换一次。',
      '0.8.1': '播放器控制栏隐藏时，也能用快捷键跳过片头或切换上一集、下一集。',
      '0.7.5': '打开工具栏菜单就能开始搜索。即使需要重新加载设置，也会保留已输入的文字。',
      '0.7.4': '在字幕加载期间关闭字幕，会取消等待中的跳转。',
      '0.7.3': '快速连按上一句或下一句时，每按一次都会跳转一句。',
      '0.7.2': '现在可以直接从工具栏菜单调整语言、主题和播放偏好。',
    },
  },
  ja: {
    title: '新着情報', history: '更新履歴', search: '更新内容やバージョンを検索…', empty: '一致する更新がありません。',
    releases: {
      '0.8.2': '矢印キーを押し続けて第2字幕の文字サイズや背景を調整しても、設定が正常に保存されます。字幕のショートカットを押し続けても、切り替わるのは一度だけです。',
      '0.8.1': 'プレーヤーの操作ボタンが隠れていても、イントロのスキップと前後のエピソードへの移動がショートカットでできます。',
      '0.7.5': 'ポップアップを開いた直後から検索できます。設定の読み込みを再試行しても入力内容は残ります。',
      '0.7.4': '字幕の読み込み中に字幕をオフにすると、保留中の移動をキャンセルします。',
      '0.7.3': '前後の字幕に移動するキーを連打しても、押した回数だけ一つずつ移動します。',
      '0.7.2': 'ツールバーのポップアップから言語、テーマ、再生設定を変更できます。',
    },
  },
  ko: {
    title: '새 소식', history: '전체 변경 내역', search: '업데이트 내용 또는 버전 검색…', empty: '일치하는 업데이트가 없습니다.',
    releases: {
      '0.8.2': '화살표 키를 길게 눌러 보조 자막의 크기나 배경을 조절해도 설정이 정상적으로 저장됩니다. 자막 단축키를 길게 눌러도 자막은 한 번만 전환됩니다.',
      '0.8.1': '플레이어 컨트롤이 숨겨져 있어도 단축키로 인트로를 건너뛰거나 이전 화, 다음 화로 이동할 수 있습니다.',
      '0.7.5': '팝업을 열자마자 검색할 수 있습니다. 설정을 다시 불러와도 검색어는 유지됩니다.',
      '0.7.4': '자막을 불러오는 중에 자막을 끄면 대기 중인 이동이 취소됩니다.',
      '0.7.3': '이전 또는 다음 자막 키를 빠르게 여러 번 눌러도 한 번에 한 문장씩 이동합니다.',
      '0.7.2': '도구 모음 팝업에서 바로 언어, 테마, 재생 환경설정을 변경할 수 있습니다.',
    },
  },
  es: {
    title: 'Novedades', history: 'Todos los cambios', search: 'Buscar novedades o versiones…', empty: 'No se encontraron novedades.',
    releases: {
      '0.8.2': 'La configuración se sigue guardando después de mantener pulsada una flecha para ajustar el tamaño o el fondo del subtítulo secundario. Al mantener pulsado el atajo de subtítulos, ahora solo cambian una vez.',
      '0.8.1': 'Los atajos para omitir la introducción y cambiar de episodio ya funcionan con los controles del reproductor ocultos.',
      '0.7.5': 'Busca en cuanto se abra el menú de la barra de herramientas. Si vuelves a cargar la configuración, se conserva la búsqueda.',
      '0.7.4': 'Al desactivar los subtítulos mientras se cargan, se cancela el salto pendiente.',
      '0.7.3': 'Cada pulsación de Anterior o Siguiente mueve un subtítulo, incluso si pulsas varias veces seguidas.',
      '0.7.2': 'Cambia el idioma, el tema y las preferencias de reproducción desde la barra de herramientas.',
    },
  },
  'pt-BR': {
    title: 'Novidades', history: 'Todas as alterações', search: 'Buscar novidades ou versões…', empty: 'Nenhuma atualização encontrada.',
    releases: {
      '0.8.2': 'As configurações continuam sendo salvas depois que você mantém uma seta pressionada para ajustar o tamanho ou o fundo da legenda secundária. Manter o atalho de legendas pressionado agora as alterna só uma vez.',
      '0.8.1': 'Os atalhos para pular a abertura e trocar de episódio agora funcionam com os controles do player ocultos.',
      '0.7.5': 'Comece a digitar assim que o menu abrir. A busca é mantida mesmo se você precisar recarregar as configurações.',
      '0.7.4': 'Desativar as legendas durante o carregamento cancela o salto pendente.',
      '0.7.3': 'Cada toque em Anterior ou Próxima muda uma legenda, mesmo com vários toques rápidos.',
      '0.7.2': 'Altere o idioma, o tema e as preferências de reprodução direto na barra de ferramentas.',
    },
  },
  fr: {
    title: 'Nouveautés', history: 'Historique complet', search: 'Rechercher par mot ou version…', empty: 'Aucune mise à jour trouvée.',
    releases: {
      '0.8.2': 'Les paramètres s’enregistrent toujours après un appui prolongé sur une flèche pour régler la taille ou le fond des sous-titres secondaires. Un appui prolongé sur le raccourci des sous-titres ne les bascule plus qu’une fois.',
      '0.8.1': 'Les raccourcis pour passer l’intro et changer d’épisode fonctionnent désormais même quand les commandes du lecteur sont masquées.',
      '0.7.5': 'Lancez une recherche dès l’ouverture du menu. Votre saisie est conservée si vous rechargez les paramètres.',
      '0.7.4': 'Désactiver les sous-titres pendant leur chargement annule le saut en attente.',
      '0.7.3': 'Chaque appui sur Précédent ou Suivant déplace la lecture d’un sous-titre, même en cas d’appuis rapides.',
      '0.7.2': 'Modifiez la langue, le thème et les préférences de lecture depuis la barre d’outils.',
    },
  },
  de: {
    title: 'Neuigkeiten', history: 'Alle Änderungen', search: 'Updates oder Versionen suchen…', empty: 'Keine passenden Updates gefunden.',
    releases: {
      '0.8.2': 'Einstellungen werden weiterhin gespeichert, nachdem du Größe oder Hintergrund des zweiten Untertitels mit gedrückter Pfeiltaste angepasst hast. Hältst du das Tastenkürzel für Untertitel gedrückt, werden sie nur noch einmal umgeschaltet.',
      '0.8.1': 'Die Tastenkürzel zum Überspringen des Intros und zum Wechseln der Folge funktionieren jetzt auch bei ausgeblendeter Player-Steuerung.',
      '0.7.5': 'Du kannst sofort nach dem Öffnen des Popups suchen. Die Eingabe bleibt beim erneuten Laden der Einstellungen erhalten.',
      '0.7.4': 'Wenn du Untertitel beim Laden ausschaltest, wird der ausstehende Sprung abgebrochen.',
      '0.7.3': 'Auch bei schnellem Drücken springst du mit jedem Tastendruck genau einen Untertitel vor oder zurück.',
      '0.7.2': 'Ändere Sprache, Design und Wiedergabeeinstellungen direkt im Popup der Symbolleiste.',
    },
  },
  id: {
    title: 'Yang baru', history: 'Semua perubahan', search: 'Cari pembaruan atau versi…', empty: 'Tidak ada pembaruan yang cocok.',
    releases: {
      '0.8.2': 'Pengaturan tetap tersimpan setelah Anda menahan tombol panah untuk mengatur ukuran atau latar subtitel kedua. Menahan pintasan subtitel kini hanya mengubahnya satu kali.',
      '0.8.1': 'Pintasan untuk melewati intro dan berpindah episode kini berfungsi saat kontrol pemutar tersembunyi.',
      '0.7.5': 'Mulai mengetik begitu menu terbuka. Pencarian tetap tersimpan jika Anda perlu memuat ulang pengaturan.',
      '0.7.4': 'Menonaktifkan subtitel saat masih dimuat akan membatalkan lompatan yang tertunda.',
      '0.7.3': 'Setiap kali tombol Sebelumnya atau Berikutnya ditekan, pemutaran berpindah satu subtitel, meski tombol ditekan dengan cepat.',
      '0.7.2': 'Ubah bahasa, tema, dan preferensi pemutaran langsung dari menu bilah alat.',
    },
  },
} satisfies Record<Locale, WhatsNewCopy>
