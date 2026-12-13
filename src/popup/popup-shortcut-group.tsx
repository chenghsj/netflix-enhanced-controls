import { ChevronDownIcon } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/app-ui/collapsible'
import { cn } from '@/lib/utils'

export function PopupShortcutGroup({ label, open, onOpenChange, disabled = false, scrollOnOpen = false, labelClassName, value, control, notice, children }: {
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
  disabled?: boolean
  scrollOnOpen?: boolean
  labelClassName?: string
  value?: ReactNode
  control?: ReactNode
  notice?: ReactNode
  children: ReactNode
}) {
  const valueId = useId()
  const group = useRef<HTMLElement>(null)
  const toggle = (next: boolean) => {
    onOpenChange(next)
    // Search also expands groups. Scroll only when the user expands this one.
    if (next && scrollOnOpen) requestAnimationFrame(() => group.current?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <Collapsible open={open} onOpenChange={toggle} asChild>
      <section ref={group} role="group" aria-label={label}
        className="border-b border-border/50 last:border-b-0">
        <h3 className={cn(
          'app-popup-section-title flex min-w-0 items-center text-sm transition-colors hover:bg-accent has-focus-visible:bg-accent motion-reduce:transition-none',
          open && 'border-b border-border/50',
        )}>
          <CollapsibleTrigger asChild>
            <button type="button" aria-label={label} aria-describedby={value ? valueId : undefined} disabled={disabled}
              className="flex min-h-10 min-w-0 flex-1 items-center justify-between gap-3 px-2 py-2 text-left font-normal focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className={cn('min-w-0 leading-relaxed', labelClassName)}>{label}</span>
                <ChevronDownIcon aria-hidden="true" className={cn('size-3.5 shrink-0 text-muted-foreground', !open && '-rotate-90')} />
              </span>
              {value && <span id={valueId} className="contents">{value}</span>}
            </button>
          </CollapsibleTrigger>
          {control && <span className="flex shrink-0 items-center px-2">{control}</span>}
        </h3>
        {notice}
        <CollapsibleContent forceMount className="data-[state=open]:animate-none data-[state=closed]:animate-none">
          <div hidden={!open}>{children}</div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  )
}
