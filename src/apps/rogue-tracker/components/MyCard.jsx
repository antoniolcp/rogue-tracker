import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Crown, UserRound } from 'lucide-react'
import { Avatar, Card } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { openWho, useMe, useMePerson } from '../../../lib/identity'
import { useRogueData } from '../data'
import { calculatePlayerRanking, countPlayerMVPs, fmtPct, playerHistory } from '../utils/stats'

/** "Os teus números" — resumo de quem está a usar a app (FantasyPL: "Quem és?"). */
export function MyCard() {
  const { battles, players, mvpIndex } = useRogueData()
  const person = useMePerson()
  const me = useMe('rogue', players.map((p) => p.name))

  const data = useMemo(() => {
    if (!me) return null
    const player = players.find((p) => p.name === me)
    if (!player) return null
    const ranking = calculatePlayerRanking({ players, battles, mvpIndex, minGames: 1, viewMode: 'round' })
    const pos = ranking.findIndex((p) => p.name === me) + 1
    return {
      player,
      pos,
      of: ranking.length,
      score: ranking[pos - 1]?.score,
      mvps: countPlayerMVPs(mvpIndex, me),
      form: playerHistory(battles, mvpIndex, me).slice(0, 5),
    }
  }, [me, players, battles, mvpIndex])

  if (person && !me) {
    return (
      <div className="rounded-[24px] border border-dashed border-line-strong bg-white/[0.03] p-5 text-sm text-muted">
        Olá, <span className="font-bold text-fg">{person}</span>! Ainda não tens nenhum gamertag do Rogue ligado ao teu nome.
        Pede para te ligarem em <Link to="/rogue/ferramentas" className="font-bold text-accent">Ferramentas → Pessoas</Link>.
      </div>
    )
  }

  if (!me || !data) {
    return (
      <button
        type="button"
        onClick={openWho}
        className="flex w-full cursor-pointer items-center gap-4 rounded-[24px] border border-dashed border-line-strong bg-white/[0.03] p-5 text-left transition-colors hover:bg-white/[0.06]"
      >
        <div className="grid size-12 place-items-center rounded-2xl bg-accent/12 text-accent">
          <UserRound className="size-6" />
        </div>
        <div className="flex-1">
          <div className="font-display font-bold">Quem és?</div>
          <div className="text-sm text-muted">Escolhe o teu nome para veres os teus números aqui e o teu destaque nos rankings.</div>
        </div>
        <ArrowRight className="size-5 text-muted" />
      </button>
    )
  }

  const { player, pos, of, score, mvps, form } = data
  return (
    <Card className="overflow-hidden">
      <div className="absolute -top-24 -right-16 size-64 rounded-full opacity-20 blur-3xl" style={{ background: 'var(--accent)' }} />
      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Avatar name={person} size="lg" className="ring-2 ring-accent" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold tracking-[0.2em] text-muted uppercase">Os teus números</div>
            <div className="truncate font-display text-2xl font-extrabold tracking-tight">
              {person} <span className="text-sm font-semibold text-muted">{me}</span>
            </div>
            <div className="mt-1 flex gap-1">
              {form.map((h) => (
                <Link
                  key={h.battle.id}
                  to={`/rogue/jogos/${h.battle.id}`}
                  title={`${h.battle.map} · ${h.won ? 'Vitória' : 'Derrota'}`}
                  className={cn(
                    'relative grid size-6 place-items-center rounded-md text-[10px] font-extrabold',
                    h.won ? 'bg-win/20 text-win' : 'bg-loss/20 text-loss',
                  )}
                >
                  {h.won ? 'V' : 'D'}
                  {h.isMVP && <Crown className="absolute -top-1.5 -right-1 size-3 text-gold" />}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="grid flex-1 grid-cols-4 gap-2 text-center">
          {[
            ['Ranking', pos ? `${pos}º` : '—', `de ${of}`],
            ['Score', score?.toFixed(1) ?? '—', 'geral'],
            ['Win rate', fmtPct(player.winRate), `${player.totalGames} jogos`],
            ['MVPs', mvps, 'total'],
          ].map(([label, value, hint]) => (
            <div key={label} className="rounded-2xl bg-white/[0.04] px-1 py-3">
              <div className="text-[10px] font-bold tracking-wider text-muted uppercase">{label}</div>
              <div className="font-display text-xl font-extrabold text-fg tabular">{value}</div>
              <div className="text-[10px] text-subtle">{hint}</div>
            </div>
          ))}
        </div>
        <Link to={`/rogue/jogadores/${encodeURIComponent(me)}`} className="flex items-center gap-1 text-sm font-bold text-accent sm:self-center">
          Perfil <ArrowRight className="size-4" />
        </Link>
      </div>
    </Card>
  )
}
