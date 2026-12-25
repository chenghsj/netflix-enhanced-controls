import { useSyncExternalStore, type CSSProperties } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { EXTENSION_NAME } from '@/shared/extension-name'
import { guides } from './guide'
import { Guide } from './guide-page'
import { Keys } from './key'
import { browsers, formerName, guidePath, repo, stores, type Browser, type Page } from './site'
import { Stage } from './stage'

function Header({ page }: { page: Page }) {
  return (
    <header className="top" data-over={page === 'home' || undefined}>
      <a className="name" href="/">
        <img src="/assets/mark.png" width="32" height="32" alt="" />
        {EXTENSION_NAME}
      </a>
      <nav aria-label="Main navigation">
        <a href={guidePath} aria-current={page === 'guide' ? 'page' : undefined}>
          Shortcuts
        </a>
        <a href="/#guides">Guides</a>
        <a href={repo}>GitHub</a>
        <a href="/#install">Install</a>
      </nav>
    </header>
  )
}

function getBrowser(): Browser | null {
  const { userAgent, platform, maxTouchPoints } = navigator
  if (
    /Android|iPhone|iPad|iPod|Mobile/.test(userAgent) ||
    (platform === 'MacIntel' && maxTouchPoints > 1)
  )
    return null
  if (/Edg\//.test(userAgent)) return 'Edge'
  if (/Firefox\//.test(userAgent)) return 'Firefox'
  return 'Chrome'
}

// Browser choice is fixed for the page lifetime. Use a stable server snapshot for hydration.
const subscribe = () => () => {}
const getServerBrowser = () => 'Chrome' as const

function StoreLink({ browser, label }: { browser: Browser; label: string }) {
  return (
    <Button asChild size="lg">
      <a href={stores[browser]}>
        <img src={`/assets/${browser.toLowerCase()}.svg`} width="22" height="22" alt="" /> {label}
      </a>
    </Button>
  )
}

function Opening() {
  const browser = useSyncExternalStore(subscribe, getBrowser, getServerBrowser)
  return (
    <Stage autoPlay>
      <div className="opening">
        <h1>Same show. Your keys.</h1>
        <p>
          {EXTENSION_NAME} is a free browser extension that lets you change the keyboard shortcuts on
          Netflix.
        </p>
        {browser ? (
          <StoreLink browser={browser} label={`Add to ${browser}`} />
        ) : (
          <Button asChild size="lg">
            <a href="#install">See desktop browsers</a>
          </Button>
        )}
      </div>
    </Stage>
  )
}

const defaults = [
  {
    title: 'Playback',
    rows: [
      ['Play or pause', 'Space'],
      ['Play at 2× until you let go', 'Hold Space'],
      ['Back or forward 10 seconds', '← / →'],
      ['Skip a visible intro', 'S'],
    ],
  },
  {
    title: 'Subtitles',
    rows: [
      ['Show or hide subtitles', 'C'],
      ['Previous or next line', 'A / D'],
      ['Change subtitle size', 'Shift + C'],
      ['Show or hide a second language', 'Shift + B'],
    ],
    note: 'Turn on sentence navigation before using A and D, and choose a second language before Shift + B.',
  },
  {
    title: 'Picture-in-Picture and sound',
    rows: [
      ['Open or close Picture-in-Picture', 'P'],
      ['Mute', 'M'],
    ],
    note: 'Picture-in-Picture keeps your subtitles. It needs desktop Chrome or Edge 116 or later.',
  },
]

function Settings() {
  return (
    <section className="settings">
      <img
        src="/assets/change-key.webp"
        width="448"
        height="472"
        loading="lazy"
        alt="The Record shortcut window in the extension’s settings, with Rewind changed from the left arrow to Q."
      />
      <div>
        <h2>Press the key you want</h2>
        <p>
          Open the settings, pick an action and press its new key. An action can have up to three
          shortcuts, and a jump can be anything from 1 to 300 seconds.
        </p>
        <a href={guidePath}>How to change Netflix shortcuts</a>
      </div>
    </section>
  )
}

// Keep the server markup free of inline style attributes under style-src 'self'.
// The accordion dimensions are mapped in styles.css instead.
const accordionStyle = {
  '--radix-accordion-content-height': undefined,
  '--radix-accordion-content-width': undefined,
} as CSSProperties

function Defaults() {
  return (
    <section id="guide" className="defaults">
      <div>
        <h2>Default shortcuts</h2>
        <p>These work as soon as you install. Change any of them.</p>
      </div>
      <Accordion type="multiple" defaultValue={defaults.map(({ title }) => title)}>
        {defaults.map(({ title, rows, note }) => (
          <AccordionItem key={title} value={title}>
            <AccordionTrigger>{title}</AccordionTrigger>
            <AccordionContent style={accordionStyle}>
              <dl>
                {rows.map(([action, key]) => (
                  <div key={action}>
                    <dt>{action}</dt>
                    <dd>
                      <Keys text={key} />
                    </dd>
                  </div>
                ))}
              </dl>
              {note && <p className="note">{note}</p>}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

function Guides() {
  return (
    <section id="guides" className="guides">
      <h2>Step by step</h2>
      <ul>
        {Object.values(guides).map((guide) => (
          <li key={guide.path}>
            <a href={guide.path}>{guide.heading}</a>
            <p>{guide.short}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Install() {
  return (
    <section id="install" className="install">
      <img src="/assets/platform-empty.webp" width="1600" height="900" alt="" loading="lazy" />
      <div>
        <h2>Ready for the next episode?</h2>
        <p>Install the extension, open Netflix and press a key.</p>
        <div className="stores">
          {browsers.map((browser) => (
            <StoreLink key={browser} browser={browser} label={browser} />
          ))}
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer>
      <nav aria-label="Resources">
        <a href={repo + '/blob/master/README.md'}>User guide</a>
        <a href={repo + '/blob/master/PRIVACY.md'}>Privacy</a>
        <a href={repo}>GitHub</a>
      </nav>
      <p>
        Independent extension, not affiliated with Netflix. Previously called {formerName}. Station
        footage from <a href="https://mixkit.co/free-stock-video/train-arriving-to-a-subway-station-1622/">Mixkit</a>.
      </p>
    </footer>
  )
}

export function App({ page }: { page: Page }) {
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Header page={page} />
      <main id="main">
        {page === 'home' && (
          <>
            <Opening />
            <Settings />
            <Defaults />
            <Guides />
            <Install />
          </>
        )}
        {page !== 'home' && page !== 'missing' && <Guide page={page} />}
        {page === 'missing' && (
          <div className="missing">
            <h1>Page not found</h1>
            <p>The address may have changed. The guides are listed on the homepage.</p>
            <Button asChild size="lg">
              <a href="/">Go to the homepage</a>
            </Button>
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
