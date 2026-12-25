import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sheet } from '../ui/Sheet'
import { Avatar } from '../ui/Avatar'
import { useOnline } from '../../lib/presence'
import { useMePerson } from '../../lib/identity'
import { cn } from '../../lib/cn'

const APP_LABEL = { hub: 'no Hub', rogue: 'no Rogue Tracker', gta: 'no GTA', olimpics: 'nas Olimpics', perfil: 'nos perfis' }

/** "N online" — toca para ver quem (como no GrindSET & Match). */
export function OnlinePill({ className }) {
  const online = useOnline()
  const me = useMePerson()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${online.length} online — ver quem`}
        className={cn(
          'flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-xs font-bold text-muted ring-1 ring-line transition-colors hover:text-fg',
          className,
        )}
      >
        <span className={cn('size-2 rounded-full', online.length ? 'animate-pulse bg-win' : 'bg-subtle')} />
        <span className="tabular">{online.length}</span>
        <span className="hidden sm:inline">online</span>
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={`${online.length} online`} description="Quem tem a app aberta agora.">
        {online.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Ninguém online neste momento.</p>
        ) : (
          <ul className="divide-y divide-line">
            {online.map((p) => (
              <li key={p.name}>
                <Link to={`/perfil/${encodeURIComponent(p.name)}`} onClick={() => setOpen(false)} className="flex items-center gap-3 py-3">
                  <div className="relative">
                    <Avatar name={p.name} size="md" />
                    <span className="absolute right-0 bottom-0 size-3 rounded-full bg-win ring-2 ring-surface" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">
                      {p.name}
                      {p.name === me && <span className="ml-1.5 text-xs text-muted">(tu)</span>}
                    </div>
                    <div className="text-xs text-muted">{APP_LABEL[p.app] || 'online'}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  )
}
