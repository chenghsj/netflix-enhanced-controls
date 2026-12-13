import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import extensionManifest from './manifest.config'
import { EXTENSION_NAME } from './src/shared/extension-name'
import { getCopy } from './src/shared/i18n'
import { LOCALES } from './src/shared/shortcut-types'

const resolveManifest = async (mode: 'chromium' | 'firefox') => {
  if (typeof extensionManifest !== 'function') {
    throw new Error('Expected a mode-aware extension manifest.')
  }

  return extensionManifest({
    command: 'build',
    mode,
    isSsrBuild: false,
    isPreview: false,
  })
}

describe('extension manifest', () => {
  it.each(['chromium', 'firefox'] as const)('uses the localized extension name on the %s toolbar', async mode => {
    const manifest = await resolveManifest(mode)
    expect(manifest.name).toBe('__MSG_extensionName__')
    expect(manifest.action?.default_title).toBe(manifest.name)
    expect(manifest.short_name).toBe('NF Controls')
  })

  it.each(LOCALES)('keeps the %s store name and interface in sync', locale => {
    const path = `public/_locales/${locale.replace('-', '_')}/messages.json`
    const messages = JSON.parse(readFileSync(path, 'utf8'))
    expect(messages.extensionName.message).toBe(EXTENSION_NAME)
    expect(getCopy(locale).appTitle).toBe(EXTENSION_NAME)
    expect(getCopy(locale).importWrongFormat).toContain(EXTENSION_NAME)
  })

  it.each(['chromium', 'firefox'] as const)('declares the minimum supported browser version in %s', async mode => {
    const manifest = await resolveManifest(mode)
    if (mode === 'chromium') {
      expect(manifest.minimum_chrome_version).toBe('111')
    } else {
      expect(manifest.browser_specific_settings?.gecko?.strict_min_version).toBe('142.0')
      expect(manifest).not.toHaveProperty('minimum_chrome_version')
    }
  })

  it.each(['chromium', 'firefox'] as const)('requires Netflix access and makes only subtitle CDN access optional in %s', async mode => {
    const manifest = await resolveManifest(mode)
    expect(manifest.host_permissions).toEqual(['*://*.netflix.com/*'])
    expect(manifest.optional_host_permissions).toEqual(['https://*.nflxvideo.net/*'])
  })
  it('uses a service worker for Chromium', async () => {
    const manifest = await resolveManifest('chromium')

    expect(manifest.background).toEqual({
      service_worker: 'src/background/service-worker.ts',
      type: 'module',
    })
    expect(manifest).not.toHaveProperty('browser_specific_settings')
  })

  it('uses an AMO-hosted background script for Firefox', async () => {
    const manifest = await resolveManifest('firefox')

    expect(manifest.background).toEqual({
      scripts: ['src/background/service-worker.ts'],
      persistent: false,
    })
    expect(manifest.browser_specific_settings?.gecko).toEqual({
      id: 'shortcut-override-for-netflix@chengjj',
      strict_min_version: '142.0',
      data_collection_permissions: {
        required: ['none'],
      },
    })
    expect(manifest.browser_specific_settings).not.toHaveProperty('gecko_android')
    expect(manifest.browser_specific_settings?.gecko).not.toHaveProperty('update_url')
  })
})
