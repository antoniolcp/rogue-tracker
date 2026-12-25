import { personOf, usePeople } from '../../lib/people'
import { cn } from '../../lib/cn'

/** Nome real por cima do gamertag (ex.: "Tony" / antoniolamycp9). Sem ligação, mostra só o gamertag. */
export function PlayerName({ app, tag, className, showTag = true, children }) {
  const people = usePeople()
  const person = personOf(people, app, tag)
  if (!person) {
    return (
      <span className={cn('min-w-0 truncate font-semibold', className)}>
        {tag}
        {children}
      </span>
    )
  }
  return (
    <span className={cn('inline-flex min-w-0 flex-col leading-tight', className)}>
      <span className="truncate font-bold">
        {person}
        {children}
      </span>
      {showTag && <span className="truncate text-[11px] font-medium text-muted">{tag}</span>}
    </span>
  )
}

/** Função tag → nome real (ou o próprio tag), para textos simples, pódios e gráficos. */
// eslint-disable-next-line react-refresh/only-export-components
export function useDisplayName(app) {
  const people = usePeople()
  return (tag) => personOf(people, app, tag) || tag
}
