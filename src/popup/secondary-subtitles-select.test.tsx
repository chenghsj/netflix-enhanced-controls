import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SecondarySubtitlesSelect } from './secondary-subtitles-select'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('opens the searchable title list on the saved language and keeps it when Enter confirms without navigating', async () => {
  const onChange = vi.fn()
  vi.stubGlobal('chrome', { ...chrome, tabs: { ...chrome.tabs,
    sendMessage: vi.fn((_id, _message, respond) => respond({ primaryEnabled: true, languages: ['en', 'ja'] })),
  } })
  render(<SecondarySubtitlesSelect tabId={1} locale="en" enabled language="ja" onChange={onChange} />)
  const picker = screen.getByRole('combobox', { name: 'Secondary subtitle' })
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  fireEvent.click(picker)
  const search = await screen.findByPlaceholderText('Language name or code')
  await waitFor(() => expect(search).toHaveFocus())
  expect(await screen.findByRole('option', { name: 'Japanese (ja)' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getAllByRole('option')[0]).toHaveAccessibleName('Off')
  fireEvent.keyDown(search, { key: 'Enter' })
  await waitFor(() => expect(picker).toHaveAttribute('aria-expanded', 'false'))
  expect(onChange).not.toHaveBeenCalled()

  fireEvent.click(picker)
  const reopened = await screen.findByPlaceholderText('Language name or code')
  fireEvent.keyDown(reopened, { key: 'ArrowUp' })
  expect(screen.getByRole('option', { name: 'English (en)' })).toHaveAttribute('aria-selected', 'true')
  fireEvent.keyDown(reopened, { key: 'Enter' })
  await waitFor(() => expect(onChange).toHaveBeenCalledWith('en'))
})

it('offers the catalog after a failed watch-page lookup and honors a confirmed empty title list', async () => {
  vi.useFakeTimers()
  try {
    let info: { languages: string[] } | null = null
    const onChange = vi.fn()
    const sendMessage = vi.fn((_id, _msg, respond) => respond(info))
    vi.stubGlobal('chrome', { ...chrome, permissions: { request: vi.fn().mockResolvedValue(true) }, tabs: { ...chrome.tabs, sendMessage } })
    render(<SecondarySubtitlesSelect tabId={1} locale="en" enabled={false} language={null} onChange={onChange} />)
    await act(() => vi.advanceTimersByTimeAsync(0))
    const picker = screen.getByRole('combobox', { name: 'Secondary subtitle' })
    expect(screen.getByRole('status')).toHaveTextContent('You can still choose a preferred language')
    fireEvent.click(picker)
    fireEvent.change(screen.getByPlaceholderText('Language name or code'), { target: { value: '繁中' } })
    fireEvent.click(screen.getByRole('option', { name: 'Traditional Chinese (zh-Hant)' }))
    await act(() => Promise.resolve())
    expect(onChange).toHaveBeenCalledWith('zh-Hant')
    expect(chrome.permissions.request).not.toHaveBeenCalled()

    info = { languages: [] }
    await act(() => vi.advanceTimersByTimeAsync(1500))
    expect(picker).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('No other subtitle language is available')
    info = { languages: ['en'] }
    await act(() => vi.advanceTimersByTimeAsync(1500))
    fireEvent.click(picker)
    expect(screen.getAllByRole('option').map(item => item.textContent)).toEqual(['Off', 'English (en)'])
  } finally { vi.useRealTimers() }
})

it('refreshes the open language menu on episode changes while the subtitle row is visible', async () => {
  vi.useFakeTimers()
  try {
    let languages = ['en']
    const sendMessage = vi.fn((_id, _msg, respond) => respond({ primaryEnabled: true, languages }))
    vi.stubGlobal('chrome', { ...chrome, tabs: { ...chrome.tabs, sendMessage } })
    const view = render(<SecondarySubtitlesSelect tabId={1} locale="en" enabled={false} language={null} onChange={vi.fn()} />)
    await act(() => vi.advanceTimersByTimeAsync(0))
    fireEvent.click(screen.getByRole('combobox', { name: 'Secondary subtitle' }))
    const search = screen.getByPlaceholderText('Language name or code')
    fireEvent.change(search, { target: { value: 'en' } })
    expect(screen.getByRole('option', { name: 'English (en)' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Off' })).toBeNull()
    languages = ['ja']
    await act(() => vi.advanceTimersByTimeAsync(1500))
    expect(search).toHaveValue('en')
    expect(screen.queryByRole('option', { name: 'Japanese (ja)' })).toBeNull()
    fireEvent.change(search, { target: { value: '日語' } })
    expect(screen.getByRole('option', { name: 'Japanese (ja)' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'English (en)' })).toBeNull()
    view.unmount()
    await act(() => vi.advanceTimersByTimeAsync(4000))
    expect(sendMessage).toHaveBeenCalledTimes(2)
  } finally { vi.useRealTimers() }
})

it('only shows playback feedback and retry while the saved language is active', async () => {
  const onRetry = vi.fn()
  vi.stubGlobal('chrome', { ...chrome, tabs: { ...chrome.tabs,
    sendMessage: vi.fn((_id, _msg, respond) => respond({
      primaryEnabled: true, languages: ['en'], preferredLanguage: 'en', status: 'permission',
    })),
  } })
  const props = { tabId: 1, locale: 'en' as const, language: 'en', onChange: vi.fn(), onRetry }
  const view = render(<SecondarySubtitlesSelect {...props} enabled />)
  const retry = await screen.findByRole('button', { name: 'Retry' })
  expect(screen.getByRole('status')).toHaveTextContent('Allow Netflix subtitle website access')
  fireEvent.click(retry)
  expect(onRetry).toHaveBeenCalledOnce()
  view.rerender(<SecondarySubtitlesSelect {...props} enabled={false} />)
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  expect(screen.getByRole('combobox', { name: 'Secondary subtitle' })).toHaveTextContent('English')
})

it('recognizes a regional fallback for the saved language', async () => {
  vi.stubGlobal('chrome', {
    runtime: {},
    tabs: { sendMessage: vi.fn((_tabId, _message, respond) => respond({
      watchId: '123', sessionId: 'session', primaryEnabled: true, primaryLanguage: 'ja',
      languages: ['en-US'], preferredLanguage: 'en', resolvedLanguage: 'en-US', status: 'ready',
    })) },
  })

  render(<SecondarySubtitlesSelect tabId={1} locale="en" enabled language="en" onChange={vi.fn()} />)
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  const picker = screen.getByRole('combobox', { name: 'Secondary subtitle' })
  expect(picker).toHaveAccessibleDescription('English')
  fireEvent.click(picker)
  expect(await screen.findByRole('option', { name: 'English (en)' })).toHaveAttribute('data-checked', 'true')
})
