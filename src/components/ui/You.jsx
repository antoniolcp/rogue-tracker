import { cn } from '../../lib/cn'

/** Etiqueta "TU" ao lado do nome de quem está a usar a app (FantasyPL). */
export function You({ className }) {
  return (
    <span
      className={cn(
        'ml-1.5 inline-block rounded-md bg-app-grad px-1.5 py-px align-[2px] text-[9.5px] font-extrabold tracking-wider text-accent-fg uppercase',
        className,
      )}
    >
      Tu
    </span>
  )
}
