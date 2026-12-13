import { ChevronsUpDownIcon, ExternalLinkIcon } from 'lucide-react'
import { useId, useRef, useState, type ReactElement, type ReactNode } from 'react'

import { Button } from '@/components/app-ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/app-ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/app-ui/popover'
import { cn } from '@/lib/utils'

export type ChoiceComboboxOption<Value extends string> = {
  value: Value
  label: string
  title?: string
  keywords?: string[]
  disabled?: boolean
}

type ChoiceComboboxProps<Value extends string> = {
  id?: string
  descriptionId?: string
  modal?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  value: Value
  onChange: (value: Value) => void
  changeAfterClose?: boolean
  label: string
  options: readonly ChoiceComboboxOption<Value>[]
  optionsHeading?: string
  secondaryGroup?: {
    heading: string
    options: readonly ChoiceComboboxOption<Value>[]
    links?: readonly { value: string; label: string; onSelect: () => void }[]
  }
  size?: 'sm' | 'default'
  className?: string
  trigger?: ReactElement
  triggerIcon?: ReactNode
  placeholder?: string
  search?: { placeholder: string; empty: string }
  createOption?: (query: string) => ChoiceComboboxOption<Value> | undefined
  disabled?: boolean
}

export function ChoiceCombobox<Value extends string>({
  id,
  descriptionId,
  modal,
  open: controlledOpen,
  onOpenChange,
  value,
  onChange,
  changeAfterClose = false,
  label,
  options,
  optionsHeading,
  secondaryGroup,
  size = 'sm',
  className,
  trigger,
  triggerIcon,
  placeholder,
  search,
  disabled,
  createOption,
}: ChoiceComboboxProps<Value>) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const [query, setQuery] = useState('')
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next)
    onOpenChange?.(next)
    setQuery('')
  }
  const list = useRef<HTMLDivElement>(null)
  const pendingValue = useRef<Value | null>(null)
  const allOptions = secondaryGroup ? [...options, ...secondaryGroup.options] : options
  const matches = (option: ChoiceComboboxOption<Value>) =>
    [option.value, option.label, option.title ?? '', ...(option.keywords ?? [])].join(' ').toLowerCase().includes(query.toLowerCase())
  const customOption = query.trim() && !allOptions.some(matches) ? createOption?.(query) : undefined
  const menuOptions = customOption ? [...options, customOption] : options
  const selectedDescriptionId = useId()
  const selected = allOptions.find(option => option.value === value) ?? (placeholder === undefined ? allOptions[0] : undefined)
  const selectedTitle = selected?.title ?? selected?.label
  const iconOnly = triggerIcon !== undefined
  const renderOption = (option: ChoiceComboboxOption<Value>) => (
    <CommandItem key={option.value} value={option.value} disabled={option.disabled}
      keywords={[option.label, option.title ?? option.label, ...(option.keywords ?? [])]}
      data-checked={value === option.value}
      onSelect={() => {
        if (option.value !== value) {
          if (changeAfterClose) pendingValue.current = option.value
          else onChange(option.value)
        }
        setOpen(false)
      }}>
      <span className="min-w-0 flex-1 whitespace-normal break-words" title={option.title === option.label ? undefined : option.title}>
        {option.label}
      </span>
    </CommandItem>
  )
  const defaultTrigger = (
    <Button variant="outline" size={iconOnly ? 'icon' : size}
      className={cn(iconOnly ? 'rounded-full' : 'min-w-28 justify-between pl-3', className)}>
      {iconOnly ? <>
        {triggerIcon}
        <span id={selectedDescriptionId} className="sr-only">{selected?.label}</span>
      </> : <>
        <span className="min-w-0 flex-1 truncate text-left" title={open ? undefined : selectedTitle}>
          {selected?.label ?? (createOption && value ? value : placeholder)}
        </span>
        <ChevronsUpDownIcon aria-hidden="true" data-icon="inline-end" className="opacity-50" />
      </>}
    </Button>
  )

  return (
    <Popover modal={modal} open={open} onOpenChange={nextOpen => {
      if (nextOpen && pendingValue.current !== null) return
      setOpen(nextOpen)
    }}>
      <PopoverTrigger asChild id={id} type="button" role="combobox" disabled={disabled} aria-label={label}
        aria-describedby={[iconOnly && selectedDescriptionId, descriptionId].filter(Boolean).join(' ') || undefined}>
        {trigger ?? defaultTrigger}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        onCloseAutoFocus={() => {
          const next = pendingValue.current
          pendingValue.current = null
          if (next !== null) onChange(next)
        }}
        onOpenAutoFocus={event => {
          if (search) {
            // Radix can shorten the list after cmdk's initial scroll to the selection.
            requestAnimationFrame(() => {
              list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
            })
            return
          }
          event.preventDefault()
          list.current?.focus()
        }}
        className={cn(
          'min-w-[max(10rem,var(--radix-popover-trigger-width))] max-w-(--radix-popover-content-available-width) p-0',
          search ? 'w-70 max-h-(--radix-popover-content-available-height)' : 'w-max',
        )}
      >
        <Command
          defaultValue={selected?.disabled ? undefined : selected?.value}
          label={search?.placeholder}
          filter={(itemValue, search, keywords) => {
            const haystack = `${itemValue} ${(keywords ?? []).join(' ')}`.toLowerCase()
            return itemValue === customOption?.value || haystack.includes(search.toLowerCase()) ? 1 : 0
          }}
        >
          {search && <CommandInput placeholder={search.placeholder} value={query} onValueChange={setQuery} />}
          <CommandList ref={list} label={label} className={secondaryGroup ? 'max-h-[min(22rem,calc(var(--radix-popover-content-available-height)-0.75rem))]' : 'max-h-56'}>
            {search && <CommandEmpty>{search.empty}</CommandEmpty>}
            <CommandGroup heading={optionsHeading}>
              {menuOptions.map(renderOption)}
            </CommandGroup>
            {secondaryGroup && <>
              <CommandSeparator />
              <CommandGroup heading={secondaryGroup.heading}>
                {secondaryGroup.options.map(renderOption)}
                {secondaryGroup.links?.map(link => <CommandItem key={link.value} value={link.value} keywords={[link.label]} onSelect={() => {
                  setOpen(false)
                  link.onSelect()
                }}>
                  <span className="min-w-0 flex-1 whitespace-normal break-words">{link.label}</span>
                  <CommandShortcut aria-hidden="true"><ExternalLinkIcon /></CommandShortcut>
                </CommandItem>)}
              </CommandGroup>
            </>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
