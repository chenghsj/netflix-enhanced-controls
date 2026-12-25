import { subtitleSizeFromPercent, subtitleSizePercent } from '@/shared/subtitle-size-shortcuts'
import { subtitleBackgroundFromPercent, subtitleBackgroundPercent } from '@/shared/subtitle-background'
import type { PipControlsCopy } from '@/shared/playback-copy'
import type { PipSettings, ShortcutSettings } from '@/shared/shortcut-types'

const PIP_CONTROL_MARKER = 'shortcutOverridePipControl'
const PANELS = ['size', 'background'] as const
type OptionPanel = (typeof PANELS)[number]
type SubtitlePanel = 'main' | OptionPanel

export type PipSubtitleMenuSettings = Pick<ShortcutSettings, 'pip' | 'subtitleSizeCycle' | 'subtitleBackgroundCycle'> & {
  copy: PipControlsCopy
}

type PipSubtitleMenuOptions = {
  pipWindow: Window
  button: HTMLButtonElement
  settings: PipSubtitleMenuSettings
  onSettingsChange: (settings: PipSettings) => void
  onOpenChange: (open: boolean, restoreFocus: boolean) => void
  onWindowBlur: () => void
}

const createOptionsPanel = (doc: Document, panel: OptionPanel): HTMLElement => {
  const panelElement = doc.createElement('div')
  panelElement.dataset.pipSubtitlePanel = panel
  panelElement.dataset.active = 'false'
  const panelHeading = doc.createElement('div')
  panelHeading.dataset.pipControl = 'subtitle-panel-heading'
  const back = doc.createElement('button')
  back.type = 'button'
  back.dataset.pipControl = 'subtitle-back'
  back.dataset[PIP_CONTROL_MARKER] = 'true'
  const title = doc.createElement('span')
  title.dataset.pipControl = 'subtitle-panel-title'
  title.dataset.pipSubtitlePanelTitle = panel
  panelHeading.append(back, title)
  const options = doc.createElement('div')
  options.dataset.pipControl = 'subtitle-options'
  options.setAttribute('role', 'radiogroup')
  panelElement.append(panelHeading, options)
  return panelElement
}

const createMenuElement = (doc: Document): HTMLElement => {
  const menu = doc.createElement('div')
  menu.dataset.pipControl = 'subtitle-menu'
  menu.dataset[PIP_CONTROL_MARKER] = 'true'
  menu.dataset.open = 'false'
  menu.dataset.panel = 'main'
  menu.setAttribute('role', 'dialog')

  const mainPanel = doc.createElement('div')
  mainPanel.dataset.pipSubtitlePanel = 'main'
  mainPanel.dataset.active = 'true'
  const headingRow = doc.createElement('div')
  headingRow.dataset.pipControl = 'subtitle-heading-row'
  const heading = doc.createElement('span')
  heading.dataset.pipControl = 'subtitle-heading'
  const toggle = doc.createElement('button')
  toggle.type = 'button'
  toggle.dataset.pipControl = 'subtitle-switch'
  toggle.dataset[PIP_CONTROL_MARKER] = 'true'
  toggle.setAttribute('role', 'switch')
  headingRow.append(heading, toggle)

  const navList = doc.createElement('div')
  navList.dataset.pipControl = 'subtitle-nav-list'
  for (const panel of PANELS) {
    const button = doc.createElement('button')
    button.type = 'button'
    button.dataset.pipSubtitleNav = panel
    button.dataset[PIP_CONTROL_MARKER] = 'true'
    const label = doc.createElement('span')
    label.dataset.pipSubtitleNavLabel = panel
    const value = doc.createElement('span')
    value.dataset.pipSubtitleNavValue = panel
    button.append(label, value)
    navList.append(button)
  }
  mainPanel.append(headingRow, navList)
  menu.append(mainPanel, ...PANELS.map(panel => createOptionsPanel(doc, panel)))
  return menu
}

class PipSubtitleMenu {
  readonly element: HTMLElement
  private readonly options: PipSubtitleMenuOptions
  private readonly cleanups: Array<() => void> = []
  private settings: PipSubtitleMenuSettings
  private panel: SubtitlePanel = 'main'
  private open = false

  constructor(options: PipSubtitleMenuOptions) {
    this.options = options
    this.settings = options.settings
    this.element = createMenuElement(options.pipWindow.document)
  }

  get isOpen(): boolean {
    return this.open
  }

  start(): void {
    const toggle = this.element.querySelector<HTMLButtonElement>(
      '[data-pip-control="subtitle-switch"]'
    )
    this.listen(this.options.button, 'click', () => this.setOpen(!this.open))
    if (toggle) {
      this.listen(toggle, 'click', () => {
        this.emitSettings({
          ...this.settings.pip,
          subtitlesEnabled: !this.settings.pip.subtitlesEnabled,
        })
      })
    }
    for (const nav of this.element.querySelectorAll<HTMLButtonElement>('[data-pip-subtitle-nav]')) {
      this.listen(nav, 'click', () => {
        this.setPanel(nav.dataset.pipSubtitleNav as OptionPanel, true)
      })
    }
    for (const heading of this.element.querySelectorAll<HTMLElement>(
      '[data-pip-control="subtitle-panel-heading"]'
    )) {
      this.listen(heading, 'click', () => this.setPanel('main', true))
    }
    for (const panel of PANELS) {
      this.listen(this.optionList(panel), 'change', event => {
        const radio = event.target as HTMLInputElement
        if (!radio.checked) return
        const percent = Number(radio.value)
        const { pip, subtitleSizeCycle, subtitleBackgroundCycle } = this.settings
        if (panel === 'size' && subtitleSizeCycle.includes(percent)) {
          this.emitSettings({ ...pip, subtitleSize: subtitleSizeFromPercent(percent) })
        } else if (panel === 'background' && subtitleBackgroundCycle.includes(percent)) {
          this.emitSettings({ ...pip, subtitleBackground: subtitleBackgroundFromPercent(percent) })
        }
        this.setPanel('main', true)
      })
    }
    this.listen(this.options.pipWindow.document, 'pointerdown', event => {
      if (!this.open) return
      const target = event.target as Node | null
      if (target && (this.element.contains(target) || this.options.button.contains(target))) return
      this.setOpen(false)
    }, true)
    this.listen(this.options.pipWindow, 'blur', () => {
      if (!this.open) return
      this.options.onWindowBlur()
      this.setOpen(false, false)
    })
    this.update(this.settings)
  }

  update(settings: PipSubtitleMenuSettings): void {
    this.settings = settings
    const { pip, copy } = settings
    this.options.button.setAttribute('aria-label', copy.subtitles)
    this.options.button.title = copy.subtitles
    this.options.button.dataset.enabled = pip.subtitlesEnabled.toString()
    this.options.button.setAttribute('aria-pressed', pip.subtitlesEnabled.toString())
    this.sync()
  }

  handleEscape(): boolean {
    if (!this.open) return false
    if (this.panel === 'main') this.setOpen(false)
    else this.setPanel('main', true)
    return true
  }

  destroy(): void {
    for (const cleanup of this.cleanups.splice(0)) cleanup()
    this.open = false
    this.panel = 'main'
  }

  private listen(
    target: EventTarget,
    type: string,
    listener: EventListener,
    capture = false
  ): void {
    target.addEventListener(type, listener, capture)
    this.cleanups.push(() => target.removeEventListener(type, listener, capture))
  }

  private emitSettings(settings: PipSettings): void {
    this.update({ ...this.settings, pip: settings })
    this.options.onSettingsChange(settings)
  }

  private optionList(panel: OptionPanel): HTMLElement {
    return this.element.querySelector<HTMLElement>(
      `[data-pip-subtitle-panel="${panel}"] [role="radiogroup"]`
    )!
  }

  private syncPanel(panel: OptionPanel, title: string, cycle: readonly number[], current: number): void {
    const menu = this.element
    const list = this.optionList(panel)
    const doc = list.ownerDocument
    const value = `${current}%`
    menu.querySelector(`[data-pip-subtitle-nav-label="${panel}"]`)!.textContent = title
    menu.querySelector(`[data-pip-subtitle-nav-value="${panel}"]`)!.textContent = value
    menu.querySelector(`[data-pip-subtitle-nav="${panel}"]`)!.setAttribute('aria-label', `${title}: ${value}`)
    menu.querySelector(`[data-pip-subtitle-panel-title="${panel}"]`)!.textContent = title
    list.setAttribute('aria-label', title)

    // A removed value or a legacy fixed-size shortcut can still be active.
    // Show it until the next selection without adding it to the saved cycle.
    const values = cycle.includes(current) ? cycle : [...cycle, current]
    const radios = list.querySelectorAll<HTMLInputElement>('input')
    const focused = list.contains(doc.activeElement)
    if (radios.length !== values.length || values.some((v, i) => Number(radios[i].value) !== v)) {
      list.replaceChildren(...values.map(percent => {
        const label = doc.createElement('label')
        label.dataset.pipControl = 'subtitle-option'
        const radio = doc.createElement('input')
        radio.type = 'radio'
        radio.name = `shortcut-override-pip-subtitle-${panel}`
        radio.value = String(percent)
        radio.setAttribute(`data-pip-subtitle-${panel}`, radio.value)
        radio.dataset[PIP_CONTROL_MARKER] = 'true'
        label.append(radio, `${percent}%`)
        return label
      }))
    }
    const selected = list.querySelector<HTMLInputElement>(`input[value="${current}"]`)!
    selected.checked = true
    if (focused && doc.activeElement !== selected) selected.focus()
  }

  private sync(): void {
    const { element: menu } = this
    const { copy, pip, subtitleSizeCycle, subtitleBackgroundCycle } = this.settings
    menu.setAttribute('aria-label', copy.subtitles)
    menu.querySelector('[data-pip-control="subtitle-heading"]')!.textContent = copy.subtitlesEnabled
    this.syncPanel('size', copy.subtitleFontSize, subtitleSizeCycle, subtitleSizePercent(pip.subtitleSize))
    this.syncPanel('background', copy.subtitleBackground, subtitleBackgroundCycle, subtitleBackgroundPercent(pip.subtitleBackground))
    for (const back of menu.querySelectorAll<HTMLButtonElement>('[data-pip-control="subtitle-back"]')) {
      back.setAttribute('aria-label', copy.back)
      back.title = copy.back
    }
    const toggle = menu.querySelector<HTMLButtonElement>('[data-pip-control="subtitle-switch"]')
    toggle?.setAttribute('aria-checked', pip.subtitlesEnabled.toString())
    toggle?.setAttribute('aria-label', copy.subtitlesEnabled)
  }

  private setOpen(open: boolean, restoreFocus = true): void {
    this.open = open
    this.element.dataset.open = open.toString()
    this.options.button.setAttribute('aria-expanded', open.toString())
    if (open) this.setPanel('main')
    this.options.onOpenChange(open, restoreFocus)
  }

  private setPanel(panel: SubtitlePanel, restoreFocus = false): void {
    const previousPanel = this.panel
    this.panel = panel
    this.element.dataset.panel = panel
    for (const panelElement of this.element.querySelectorAll<HTMLElement>(
      '[data-pip-subtitle-panel]'
    )) {
      panelElement.dataset.active = (
        panelElement.dataset.pipSubtitlePanel === panel
      ).toString()
    }
    if (!restoreFocus) return
    const focusTarget =
      panel === 'main'
        ? this.element.querySelector<HTMLButtonElement>(
            `[data-pip-subtitle-nav="${previousPanel === 'background' ? 'background' : 'size'}"]`
          )
        : this.element.querySelector<HTMLInputElement>(`[data-pip-subtitle-${panel}]:checked`)
    focusTarget?.focus()
  }
}

export const createPipSubtitleMenu = (options: PipSubtitleMenuOptions) =>
  new PipSubtitleMenu(options)
