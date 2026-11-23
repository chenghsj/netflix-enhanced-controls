import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SecondarySubtitlesSelect } from './secondary-subtitles-select'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('lists the episode languages and saves a selection only after subtitle access is granted', async () => {
  const request = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const onChange = vi.fn()
  vi.stubGlobal('chrome', {
    runtime: {},
    tabs: { sendMessage: vi.fn((_tabId, _message, respond) => respond({
      watchId: '123', sessionId: 'session', primaryEnabled: true, primaryLanguage: 'ja', languages: ['en', 'zh-Hant'],
      resolvedLanguage: null, preferredLanguage: null, status: 'idle',
    })) },
    permissions: { request },
  })

  const view = render(<SecondarySubtitlesSelect tabId={1} locale="en" language={null} onChange={onChange} />)
  const picker = screen.getByRole('combobox', { name: 'Secondary subtitle' })
  await waitFor(() => expect(picker).toBeEnabled())
  fireEvent.click(picker)
  const english = await screen.findByRole('radio', { name: 'English (en)' })
  expect(screen.getByRole('radio', { name: 'Traditional Chinese (zh-Hant)' })).toBeInTheDocument()
  expect(screen.queryByRole('radio', { name: 'Japanese (ja)' })).toBeNull()

  fireEvent.click(english)
  expect(request).toHaveBeenCalledWith({
    origins: ['*://*.netflix.com/*', 'https://*.nflxvideo.net/*'],
  })
  await screen.findByText(/Allow Netflix subtitle website access/)
  expect(onChange).not.toHaveBeenCalled()

  fireEvent.click(picker)
  fireEvent.click(await screen.findByRole('radio', { name: 'English (en)' }))
  await waitFor(() => expect(onChange).toHaveBeenCalledWith('en'))

  view.rerender(<SecondarySubtitlesSelect tabId={1} locale="en" language="en" onChange={onChange} />)
  fireEvent.click(picker)
  expect(await screen.findByRole('radio', { name: 'English (en)' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: 'Off' }))
  expect(onChange).toHaveBeenLastCalledWith(null)
  expect(request).toHaveBeenCalledTimes(2)
})

it('recognizes a regional fallback for the saved language', async () => {
  vi.stubGlobal('chrome', {
    runtime: {},
    tabs: { sendMessage: vi.fn((_tabId, _message, respond) => respond({
      watchId: '123', sessionId: 'session', primaryEnabled: true, primaryLanguage: 'ja',
      languages: ['en-US'], preferredLanguage: 'en', resolvedLanguage: 'en-US', status: 'ready',
    })) },
  })

  render(<SecondarySubtitlesSelect tabId={1} locale="en" language="en" onChange={vi.fn()} />)
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  expect(screen.getByRole('combobox', { name: 'Secondary subtitle' })).toHaveTextContent('English (en)')
})
