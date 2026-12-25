import { readWebVttCues, type SubtitleTiming } from './netflix-subtitles'
export type { SubtitleTiming } from './netflix-subtitles'
import { SUBTITLE_NAVIGATION_ACTIONS, type KeyBinding, type ShortcutBinding, type Locale } from './shortcut-types'

export type SubtitleNavigationFailureCode = 'bridge' | 'watch' | 'player' | 'track' | 'document' | 'download' | 'permission' | 'timeout' | 'parse' | 'seek'
export const SUBTITLE_NAVIGATION_FAILURE_COPY: Record<Locale, Record<SubtitleNavigationFailureCode, string>> = {
  en: { bridge: 'Subtitle bridge unavailable. Reload the extension and Netflix tab.', watch: 'Open a Netflix video first.', player: 'Player not ready. Start playback and retry.', track: 'Enable a Netflix subtitle track first.', document: 'Subtitle timing is not available yet. Start playback, then retry.', download: 'Subtitle download failed. Reload the extension and Netflix tab; check subtitle website access.', permission: 'Subtitle website access is missing. Enable Netflix subtitle host access in the extension permissions.', timeout: 'Subtitle download timed out. Press the shortcut to retry.', parse: 'This subtitle format could not be read. Try another subtitle track.', seek: 'Netflix did not accept the subtitle jump. Retry.' },
  'zh-TW': { bridge: '字幕連線未就緒，請重新載入擴充功能和 Netflix 分頁。', watch: '請先開啟 Netflix 影片。', player: '播放器尚未就緒，請先播放影片再重試。', track: '請先開啟 Netflix 字幕。', document: '尚未取得字幕時間，請先播放影片再重試。', download: '字幕下載失敗，請重新載入擴充功能和 Netflix 分頁，並確認字幕來源的網站存取權。', permission: '字幕來源未授權，請在擴充功能權限中啟用 Netflix 字幕網站存取權。', timeout: '字幕下載逾時，請再次按下快捷鍵重試。', parse: '無法讀取這個字幕格式，請嘗試其他字幕軌。', seek: 'Netflix 未接受字幕跳轉，請重試。' },
  'zh-CN': { bridge: '字幕连接未就绪，请重新加载扩展和 Netflix 标签页。', watch: '请先打开 Netflix 视频。', player: '播放器尚未就绪，请先播放视频再重试。', track: '请先开启 Netflix 字幕。', document: '尚未获取字幕时间，请先播放视频再重试。', download: '字幕下载失败，请重新加载扩展和 Netflix 标签页，并确认字幕来源的网站访问权限。', permission: '字幕来源未授权，请在扩展权限中启用 Netflix 字幕网站访问权限。', timeout: '字幕下载超时，请再次按下快捷键重试。', parse: '无法读取这个字幕格式，请尝试其他字幕轨。', seek: 'Netflix 未接受字幕跳转，请重试。' },
  ja: { bridge: '字幕接続を利用できません。拡張機能と Netflix タブを再読み込みしてください。', watch: 'Netflix の動画を開いてください。', player: 'プレーヤーの準備ができていません。再生して再試行してください。', track: 'Netflix の字幕を有効にしてください。', document: '字幕の時間情報がありません。再生して再試行してください。', download: '字幕のダウンロードに失敗しました。拡張機能とタブを再読み込みし、サイトへのアクセスを確認してください。', permission: '字幕サイトへのアクセス権限がありません。拡張機能の権限で Netflix 字幕サイトへのアクセスを有効にしてください。', timeout: '字幕のダウンロードがタイムアウトしました。キーを押して再試行してください。', parse: '字幕形式を読み取れません。別の字幕を試してください。', seek: 'Netflix が字幕への移動を受け付けませんでした。再試行してください。' },
  ko: { bridge: '자막 연결을 사용할 수 없습니다. 확장 프로그램과 Netflix 탭을 새로고침하세요.', watch: 'Netflix 동영상을 먼저 여세요.', player: '플레이어가 준비되지 않았습니다. 재생 후 다시 시도하세요.', track: 'Netflix 자막을 먼저 켜세요.', document: '자막 시간 정보가 아직 없습니다. 재생 후 다시 시도하세요.', download: '자막 다운로드에 실패했습니다. 확장 프로그램과 탭을 새로고침하고 사이트 접근 권한을 확인하세요.', permission: '자막 사이트 접근 권한이 없습니다. 확장 프로그램 권한에서 Netflix 자막 사이트 접근을 허용하세요.', timeout: '자막 다운로드 시간이 초과되었습니다. 단축키를 눌러 다시 시도하세요.', parse: '이 자막 형식을 읽을 수 없습니다. 다른 자막을 시도하세요.', seek: 'Netflix가 자막 이동을 수락하지 않았습니다. 다시 시도하세요.' },
  es: {
    bridge: 'No hay conexión con los subtítulos. Recarga la extensión y la pestaña de Netflix.',
    watch: 'Abre primero un video de Netflix.',
    player: 'El reproductor aún no está listo. Inicia la reproducción e inténtalo de nuevo.',
    track: 'Activa primero una pista de subtítulos de Netflix.',
    document: 'Todavía no se conocen los tiempos de los subtítulos. Inicia la reproducción e inténtalo de nuevo.',
    download: 'No se pudieron descargar los subtítulos. Recarga la extensión y la pestaña de Netflix y comprueba el acceso al sitio de subtítulos.',
    permission: 'Falta acceso al sitio de subtítulos. Permítelo en los permisos de la extensión.',
    timeout: 'Se agotó el tiempo de descarga. Pulsa el atajo para reintentar.',
    parse: 'No se pudo leer este formato. Prueba con otra pista de subtítulos.',
    seek: 'Netflix no aceptó el salto. Inténtalo de nuevo.',
  },
  'pt-BR': {
    bridge: 'Sem conexão com as legendas. Recarregue a extensão e a aba da Netflix.',
    watch: 'Abra primeiro um vídeo da Netflix.',
    player: 'O player ainda não está pronto. Inicie a reprodução e tente de novo.',
    track: 'Ative primeiro uma faixa de legendas da Netflix.',
    document: 'Os tempos das legendas ainda não estão disponíveis. Inicie a reprodução e tente de novo.',
    download: 'Falha ao baixar as legendas. Recarregue a extensão e a aba da Netflix e confira o acesso ao site de legendas.',
    permission: 'Falta acesso ao site de legendas. Permita o acesso nas permissões da extensão.',
    timeout: 'O download das legendas demorou demais. Pressione o atalho para tentar de novo.',
    parse: 'Não foi possível ler este formato. Tente outra faixa de legendas.',
    seek: 'A Netflix recusou o salto. Tente de novo.',
  },
  fr: {
    bridge: 'Connexion aux sous-titres indisponible. Rechargez l’extension et l’onglet Netflix.',
    watch: 'Ouvrez d’abord une vidéo Netflix.',
    player: 'Le lecteur n’est pas prêt. Lancez la lecture et réessayez.',
    track: 'Activez d’abord une piste de sous-titres Netflix.',
    document: 'Les repères de temps ne sont pas encore disponibles. Lancez la lecture et réessayez.',
    download: 'Le téléchargement des sous-titres a échoué. Rechargez l’extension et l’onglet Netflix, puis vérifiez l’accès au site de sous-titres.',
    permission: 'L’accès au site de sous-titres est requis. Accordez-le dans les autorisations de l’extension.',
    timeout: 'Le téléchargement a expiré. Appuyez sur le raccourci pour réessayer.',
    parse: 'Impossible de lire ce format. Essayez une autre piste de sous-titres.',
    seek: 'Netflix n’a pas effectué le saut. Réessayez.',
  },
  de: {
    bridge: 'Keine Verbindung zu den Untertiteln. Laden Sie die Erweiterung und den Netflix-Tab neu.',
    watch: 'Öffnen Sie zuerst ein Netflix-Video.',
    player: 'Der Player ist noch nicht bereit. Starten Sie die Wiedergabe und versuchen Sie es erneut.',
    track: 'Aktivieren Sie zuerst eine Netflix-Untertitelspur.',
    document: 'Die Zeitdaten der Untertitel fehlen noch. Starten Sie die Wiedergabe und versuchen Sie es erneut.',
    download: 'Untertitel konnten nicht heruntergeladen werden. Laden Sie die Erweiterung und den Netflix-Tab neu und prüfen Sie den Websitezugriff.',
    permission: 'Der Zugriff auf die Untertitel-Website fehlt. Erteilen Sie ihn in den Berechtigungen der Erweiterung.',
    timeout: 'Der Untertitel-Download hat zu lange gedauert. Drücken Sie das Tastenkürzel erneut.',
    parse: 'Dieses Untertitelformat konnte nicht gelesen werden. Probieren Sie eine andere Untertitelspur.',
    seek: 'Netflix hat den Sprung nicht ausgeführt. Versuchen Sie es erneut.',
  },
  id: {
    bridge: 'Koneksi ke subtitel tidak tersedia. Muat ulang ekstensi dan tab Netflix.',
    watch: 'Buka video Netflix terlebih dahulu.',
    player: 'Pemutar belum siap. Mulai pemutaran dan coba lagi.',
    track: 'Aktifkan trek subtitel Netflix terlebih dahulu.',
    document: 'Waktu subtitel belum tersedia. Mulai pemutaran dan coba lagi.',
    download: 'Subtitel gagal diunduh. Muat ulang ekstensi dan tab Netflix, lalu periksa akses ke situs subtitel.',
    permission: 'Akses ke situs subtitel belum diberikan. Izinkan akses di pengaturan izin ekstensi.',
    timeout: 'Unduhan subtitel kehabisan waktu. Tekan pintasan untuk mencoba lagi.',
    parse: 'Format subtitel ini tidak dapat dibaca. Coba trek subtitel lain.',
    seek: 'Netflix tidak menerima lompatan. Coba lagi.',
  },
}

import type { SubtitleNavigationAction } from './shortcut-types'
export type { SubtitleNavigationAction } from './shortcut-types'
type DefaultSubtitleNavigationBindings = Record<Exclude<SubtitleNavigationAction, 'replay'>, ShortcutBinding & { key: KeyBinding }> & { replay: ShortcutBinding }
export const DEFAULT_SUBTITLE_NAVIGATION_BINDINGS = Object.fromEntries(SUBTITLE_NAVIGATION_ACTIONS.map((action, index) => [action, { enabled: action !== 'replay', key: action === 'replay' ? null : { code: ['KeyA', 'KeyD', 'KeyS', 'KeyW'][index], key: ['a', 'd', 's', 'w'][index], ctrl: false, alt: false, shift: false, meta: false } }])) as DefaultSubtitleNavigationBindings
export function subtitleTimings(input: string): SubtitleTiming[] {
  const timings = readWebVttCues(input, text => text)
  const byStart = new Map<number, SubtitleTiming>()
  for (const { startMs, endMs } of timings) {
    const existing = byStart.get(startMs)
    if (!existing || endMs > existing.endMs) byStart.set(startMs, { startMs, endMs })
  }
  return [...byStart.values()].sort((a, b) => a.startMs - b.startMs)
}

export function subtitleTarget(timings: readonly SubtitleTiming[], currentMs: number, action: Exclude<SubtitleNavigationAction, 'playback'>): number | null {
  if (!Number.isFinite(currentMs)) return null
  const nextIndex = timings.findIndex(cue => cue.startMs > currentMs)
  if (action === 'next') return timings[nextIndex]?.startMs ?? null

  const currentIndex = nextIndex === -1 ? timings.length - 1 : nextIndex - 1
  if (action === 'replay') return timings[Math.max(0, currentIndex)]?.startMs ?? null

  // An earlier-starting cue can still be active after a later one ends.
  let latestEnded: SubtitleTiming | undefined
  for (let index = currentIndex; index >= 0; index--) {
    const cue = timings[index]
    if (cue.endMs > currentMs) return timings[index - 1]?.startMs ?? null
    if (!latestEnded || cue.endMs > latestEnded.endMs) latestEnded = cue
  }
  return latestEnded?.startMs ?? null
}
