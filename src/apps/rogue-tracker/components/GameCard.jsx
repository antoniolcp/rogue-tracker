import { Link } from 'react-router-dom'
import { Crown, MapPin } from 'lucide-react'
import { Avatar, useDisplayName } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { useIsMe } from '../../../lib/identity'
import { battleDate, isPlayerWinner } from '../utils/stats'

export function ScoreLine({ battle, className }) {
  const t1 = battle.team1Rounds || 0
  const t2 = battle.team2Rounds || 0
  const t1Won = battle.result === 'win'
  return (
    <div className={cn('flex items-center gap-2 font-display text-xl font-bold tabular', className)}>
      <span className={t1Won ? 'text-win' : 'text-muted'}>{t1}</span>
      <span className="text-subtle">–</span>
      <span className={!t1Won ? 'text-win' : 'text-muted'}>{t2}</span>
    </div>
  )
}

export function GameCard({ battle, mvp, label, compact = false }) {
  const d = battleDate(battle)
  const isMe = useIsMe('rogue')
  const display = useDisplayName('rogue')
  const mine = [...(battle.team1 || []), ...(battle.team2 || [])].find((p) => isMe(p.name))
  const iWon = mine ? isPlayerWinner(battle, mine) : null
  return (
    <Link
      to={`/rogue/jogos/${battle.id}`}
      className={cn(
        'group flex items-center gap-4 rounded-[22px] border border-line bg-surface transition-all hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-2 active:scale-[0.99]',
        compact ? 'p-3' : 'p-4',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-muted">
          <MapPin className="size-3.5 text-accent" />
          <span className="truncate font-medium text-fg">{battle.map || 'Mapa desconhecido'}</span>
          {label && <span className="text-subtle">· {label}</span>}
        </div>
        <div className="mt-1 text-xs text-subtle tabular">
          {d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })} ·{' '}
          {d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
      {mine && (
        <span
          title={iWon ? 'Ganhaste' : 'Perdeste'}
          className={cn('rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold uppercase', iWon ? 'bg-win/15 text-win' : 'bg-loss/15 text-loss')}
        >
          {iWon ? 'V' : 'D'}
        </span>
      )}
      <ScoreLine battle={battle} className={compact ? 'text-lg' : ''} />
      {mvp && (
        <div className="hidden min-w-0 items-center gap-2 sm:flex sm:w-36">
          <Avatar name={mvp.name} size="xs" />
          <span className="truncate text-xs text-muted">{display(mvp.name)}</span>
          <Crown className="size-3.5 shrink-0 text-gold" />
        </div>
      )}
    </Link>
  )
}
