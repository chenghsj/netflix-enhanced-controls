import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { EXTENSION_NAME } from '@/shared/extension-name'
import { App } from './app'
import { guide } from './guide'
import { pageFor } from './site'
import './styles.css'

const root = document.getElementById('root')!
const page = pageFor(location.pathname)
const app = <App page={page} />

if (import.meta.env.DEV) {
  // In development the browser looks for fragment targets before Vite renders the page.
  document.title = page === 'guide' ? guide.title : EXTENSION_NAME
  const client = createRoot(root)
  flushSync(() => client.render(app))
  if (location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
  }
} else {
  hydrateRoot(root, app)
}
