import { useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { ArrowRight, ArrowUpRight, Download } from 'lucide-react'
import { GitHubIcon } from '@/components/github-icon'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { EXTENSION_NAME } from '@/shared/extension-name'
import { Demo } from './demo'
import { Guide } from './guide-page'
import { Film, SettingsPreview } from './media-dialog'
import { browsers, guidePath, repo, stores, type Browser, type Page } from './site'

function Brand() {
  return (
    <a className="brand" href="/">
      <img src="/assets/mark.png" width="44" height="44" alt="" />
      {EXTENSION_NAME}
    </a>
  )
}

function Header({ page }: { page: Page }) {
  return (
    <header className="masthead">
      <div className="wrap">
        <Brand />
        <nav aria-label="Main navigation">
          <a href="/#demo">Live demo</a>
          <a href={guidePath} aria-current={page === 'guide' ? 'page' : undefined}>
            Shortcut guide
          </a>
          <a href={repo}>
            <GitHubIcon className="size-5" /> GitHub
          </a>
        </nav>
        <Button asChild className="nav-action">
          <a href="/#install">
            <span className="full">Get extension</span>
            <span className="compact">Install</span>
            <ArrowUpRight data-icon="inline-end" />
          </a>
        </Button>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="wrap">
      <div className="foot-top">
        <Brand />
        <nav aria-label="Resources">
          <a href={repo + '/blob/master/README.md'}>User guide</a>
          <a href={repo + '/blob/master/PRIVACY.md'}>Privacy</a>
          <a href={repo}>
            GitHub <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </nav>
      </div>
      <p>Independent extension. Unaffiliated with Netflix.</p>
      <p>
        Film excerpt and stills from <a href="https://durian.blender.org/">Sintel</a> by Blender
        Foundation. Cropped and retimed under{' '}
        <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.
      </p>
    </footer>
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

function BrowserIcon({ browser }: { browser: Browser }) {
  return <img src={`/assets/${browser.toLowerCase()}.svg`} width="24" height="24" alt="" />
}

function Hero({ onPlay }: { onPlay: () => void }) {
  const browser = useSyncExternalStore(subscribe, getBrowser, getServerBrowser)
  const [first, second] = browsers.filter((item) => item !== browser)
  return (
    <section className="hero wrap">
      <div className="pitch">
        <h1>
          Your keys. <span>Your pace.</span>
        </h1>
        <p className="lead">
          Customize your Netflix shortcuts. Replay a line of dialogue, skip ahead, or hold a key for 2×
          speed.
        </p>
      </div>
      <div className="get">
        <div className="actions">
          <Button size="lg" asChild>
            {browser ? (
              <a href={stores[browser]}>
                <BrowserIcon browser={browser} /> Add to {browser}
              </a>
            ) : (
              <a href="#install">
                <Download data-icon="inline-start" /> Choose a browser
              </a>
            )}
          </Button>
          <Film onPlay={onPlay} />
        </div>
        <p className="alternatives">
          {browser ? (
            <>
              Also available for <a href={stores[first]}>{first}</a> and{' '}
              <a href={stores[second]}>{second}</a>
            </>
          ) : (
            'For Chrome, Edge and Firefox on desktop.'
          )}
        </p>
      </div>
    </section>
  )
}

const groups = [
  {
    title: 'Playback',
    intro: 'Hold the play key for 2× speed. Release it to return to your previous speed.',
    rows: [
      ['Play / pause', 'Space'],
      ['Rewind / forward 10 seconds', '← / →'],
      ['Skip a visible intro', 'S'],
    ],
  },
  {
    title: 'Subtitles',
    intro: 'Turn on sentence navigation in settings to jump between lines of dialogue.',
    rows: [
      ['Previous / next line', 'A / D'],
      ['Show or hide subtitles', 'C'],
      ['Cycle subtitle size', 'Shift + C'],
    ],
  },
  {
    title: 'Picture-in-Picture',
    intro: 'Keep the movie and its subtitles above other windows in Chrome or Edge 116 and later.',
    rows: [
      ['Open or close Picture-in-Picture', 'P'],
      ['Mute', 'M'],
    ],
  },
]

// Keep the server markup free of inline style attributes under style-src 'self'.
// The accordion dimensions are mapped in styles.css instead.
const accordionStyle = {
  '--radix-accordion-content-height': undefined,
  '--radix-accordion-content-width': undefined,
} as CSSProperties

function Shortcuts() {
  return (
    <section id="guide" className="wrap block-pad settings">
      <div>
        <h2>Make it yours.</h2>
        <p className="section-copy">
          Start with these default shortcuts. Change any key in the extension settings.
        </p>
        <Accordion type="single" collapsible defaultValue="Playback">
          {groups.map(({ title, intro, rows }) => (
            <AccordionItem key={title} value={title}>
              <AccordionTrigger>{title}</AccordionTrigger>
              <AccordionContent style={accordionStyle}>
                <p>{intro}</p>
                <dl>
                  {rows.map(([label, key]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <Kbd>{key}</Kbd>
                      </dd>
                    </div>
                  ))}
                </dl>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <a className="text-link" href={guidePath}>
          Read the shortcut guide <ArrowRight className="size-5" aria-hidden="true" />
        </a>
      </div>
      <SettingsPreview />
    </section>
  )
}

function Install() {
  return (
    <section id="install">
      <div className="wrap install-content">
        <div>
          <h2>Pick your browser.</h2>
          <p className="section-copy">
            Install the extension, open Netflix, and set your own shortcuts.
          </p>
          <div className="actions">
            {browsers.map((browser) => (
              <Button key={browser} variant="secondary" size="lg" asChild>
                <a href={stores[browser]} aria-label={`Install on ${browser}`}>
                  <BrowserIcon browser={browser} /> {browser}
                  <ArrowUpRight data-icon="inline-end" />
                </a>
              </Button>
            ))}
          </div>
        </div>
        <img src="/assets/keyboard.webp" width="900" height="600" alt="" loading="lazy" />
      </div>
    </section>
  )
}

function Home() {
  const sample = useRef<HTMLVideoElement>(null)
  return (
    <>
      <Hero onPlay={() => sample.current?.pause()} />
      <Demo videoRef={sample} />
      <Shortcuts />
      <Install />
    </>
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
        {page === 'home' && <Home />}
        {page === 'guide' && <Guide />}
        {page === 'missing' && (
          <div className="wrap block-pad missing">
            <h1>Page not found.</h1>
            <Button asChild>
              <a href="/">Back to the homepage</a>
            </Button>
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
