import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'

import { Button } from '@/components/app-ui/button'
import { Input } from '@/components/app-ui/input'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/app-ui/popover'
import type { ChoiceComboboxOption } from '@/components/choice-combobox'
import { cn } from '@/lib/utils'
import { matchesSearchText } from '@/shared/search'

type LanguageOption = ChoiceComboboxOption<string> & { checked?: boolean }

type LanguagePickerProps<Option extends LanguageOption> = {
  value: readonly string[]
  onChange: (value: string[], option: Option) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  options: readonly Option[]
  label: string
  placeholder: string
  selectionLabel: string
  selection?: 'single' | 'multiple'
  modal?: boolean
  anchor?: ReactElement
  search: { placeholder: string; empty: string }
  createOptions?: (query: string) => readonly Option[]
  disabled?: boolean
  className?: string
  id?: string
  descriptionId?: string
}

export function LanguagePicker<Option extends LanguageOption>({
  value, onChange, open, onOpenChange, options, label, placeholder, selectionLabel, selection = 'multiple',
  modal, anchor, search, createOptions, disabled, className, id, descriptionId,
}: LanguagePickerProps<Option>) {
  const groupId = useId()
  const [query, setQuery] = useState('')
  const anchorRef = useRef<HTMLDivElement>(null)
  const choices = useRef<HTMLDivElement>(null)
  const single = selection === 'single'
  const matches = (option: LanguageOption) =>
    matchesSearchText([option.value, option.label, option.title ?? '', ...(option.keywords ?? [])], query)
  const matchesInCatalog = options.filter(matches)
  const customOptions = query.trim() && !matchesInCatalog.length ? createOptions?.(query) ?? [] : []
  const visibleOptions = customOptions.length ? customOptions : matchesInCatalog

  const changeOpen = (next: boolean) => {
    setQuery('')
    onOpenChange(next)
  }

  const select = (option: Option) => {
    if (single) {
      onChange([option.value], option)
      changeOpen(false)
      return
    }
    const next = value.includes(option.value)
      ? value.filter(selected => selected !== option.value)
      : [...value, option.value]
    onChange(next, option)
  }

  const moveFocus = (event: KeyboardEvent, fromSearch = false) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const inputs = Array.from(choices.current?.querySelectorAll<HTMLInputElement>('input:not(:disabled)') ?? [])
    if (!inputs.length) return
    event.preventDefault()
    const current = inputs.indexOf(event.target as HTMLInputElement)
    const next = fromSearch || current < 0
      ? event.key === 'ArrowDown' ? 0 : inputs.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + inputs.length) % inputs.length
    inputs[next].focus()
  }

  return (
    <Popover modal={modal} open={open} onOpenChange={changeOpen}>
      {anchor ? <PopoverAnchor asChild ref={anchorRef}>{anchor}</PopoverAnchor> : <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-haspopup="dialog" aria-describedby={descriptionId}
          aria-label={label} aria-expanded={open} disabled={disabled}
          className={cn('min-w-28 justify-between pl-3', className)}>
          <span className="min-w-0 flex-1 truncate text-left" title={value.length ? selectionLabel : undefined}>
            {value.length ? selectionLabel : placeholder}
          </span>
          <ChevronsUpDownIcon aria-hidden="true" data-icon="inline-end" className="opacity-50" />
        </Button>
      </PopoverTrigger>}
      <PopoverContent align="end" collisionPadding={8} aria-label={label}
        onCloseAutoFocus={event => {
          if (!anchorRef.current) return
          event.preventDefault()
          anchorRef.current.focus({ preventScroll: true })
        }}
        className="w-max min-w-[max(10rem,var(--radix-popover-trigger-width))] max-w-(--radix-popover-content-available-width) gap-0 p-1">
        <div className="p-1 pb-0">
          <Input aria-label={search.placeholder} placeholder={search.placeholder} value={query}
            onChange={event => setQuery(event.target.value)} onKeyDown={event => moveFocus(event, true)} />
        </div>
        <div ref={choices} role={single ? 'radiogroup' : 'group'} aria-label={label} className="max-h-56 overflow-y-auto p-1"
          onKeyDown={event => moveFocus(event)}>
          {!visibleOptions.length && <p role="status" className="px-2 py-4 text-center text-sm text-muted-foreground">{search.empty}</p>}
          {visibleOptions.map(option => {
            const checked = option.checked || value.includes(option.value)
            return <label key={option.value} data-slot="command-item" title={option.title} className={cn(
              'relative flex min-h-8 items-center gap-2 px-2 py-1.5 text-sm select-none',
              option.disabled ? 'cursor-default opacity-50' : 'cursor-pointer hover:bg-[var(--ui-option-active-bg)] hover:text-[color:var(--ui-option-active-fg)] has-focus-visible:bg-[var(--ui-option-active-bg)] has-focus-visible:text-[color:var(--ui-option-active-fg)]',
            )}>
              <input type={single ? 'radio' : 'checkbox'} name={single ? groupId : undefined}
                checked={checked} disabled={option.disabled} onChange={() => select(option)}
                onClick={single && checked ? () => changeOpen(false) : undefined}
                className="absolute inset-0 size-full cursor-[inherit] opacity-0" />
              <span className="min-w-0 flex-1 whitespace-normal break-words">{option.label}</span>
              <CheckIcon aria-hidden="true" className={cn('pointer-events-none size-4 shrink-0', !checked && 'opacity-0')} />
            </label>
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
