import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { Avatar, PageHeader, PageSkeleton, You } from '../../components/ui'
import { cn } from '../../lib/cn'
import { useMePerson } from '../../lib/identity'
import { useOnline } from '../../lib/presence'
import { usePeopleStats } from './usePersonStats'

export default function Profiles() {
  const { list, loading } = usePeopleStats()
  const online = useOnline()
  const me = useMePerson()
  if (loading) return <PageSkeleton />

  const isOnline = (n) => online.some((o) => o.name === n)
  const games = (p) => p.rogue.reduce((s, e) => s + e.player.totalGames, 0)
  const races = (p) => p.gta.reduce((s, e) => s + e.player.stats.races, 0)
  // Só quem tem jogos no Rogue ou corridas no GTA
  const sorted = list.filter((p) => games(p) + races(p) > 0).sort(
    (a, b) => (b.name === me) - (a.name === me) || isOnline(b.name) - isOnline(a.name) || games(b) + races(b) - (games(a) + races(a)) || a.name.localeCompare(b.name, 'pt'),
  )

  return (
    <>
      <PageHeader eyebrow="A malta" icon={Users} title="Perfis" description={`${sorted.length} pessoas · ${online.length} online agora`} />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {sorted.map((p) => {
          const g = games(p)
          const r = races(p)
          return (
            <Link
              key={p.name}
              to={`/perfil/${encodeURIComponent(p.name)}`}
              className={cn(
                'flex items-center gap-3 rounded-[22px] border border-line bg-surface p-3 transition-all hover:-translate-y-0.5 hover:border-line-strong active:scale-[0.98]',
                p.name === me && 'shadow-[inset_0_0_0_1.5px_var(--accent)]',
              )}
            >
              <div className="relative">
                <Avatar name={p.name} size="md" />
                {isOnline(p.name) && <span className="absolute right-0 bottom-0 size-3 rounded-full bg-win ring-2 ring-surface" />}
              </div>
              <div className="min-w-0">
                <div className="truncate font-extrabold">
                  {p.name}
                  {p.name === me && <You />}
                </div>
                <div className="truncate text-xs text-muted">
                  {[g && `${g} jogos`, r && `${r} corridas`].filter(Boolean).join(' · ')}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </>
  )
}
