import { Kbd } from '@/components/ui/kbd'

/** Keyboard keys as they are written in the guides: "Shift + C", or "A / D" for a choice. */
export function Keys({ text }: { text: string }) {
  return (
    <span className="keys">
      {text.split(' / ').map((combo) => (
        <Kbd key={combo}>{combo}</Kbd>
      ))}
    </span>
  )
}
