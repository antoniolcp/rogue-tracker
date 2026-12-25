import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Car, Crosshair, Crown, Repeat } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState } from '../../components/ui'
import { PageSkeleton } from '../../components/ui/Skeleton'
import { cn } from '../../lib/cn'
import { openWho, useMePerson } from '../../lib/identity'
import { useOnline } from '../../lib/presence'
import { usePeopleStats } from './usePersonStats'

const APP_LABEL = { hub: 'no Hub', rogue: 'no Rogue Tracker', gta: 'no GTA', olimpics: 'nas Olimpics', perfil: 'nos perfis' }

export default function Profile() {
  const { nome } = useParams()
  const name = decodeURIComponent(nome)
  const { list, loading } = usePeopleStats()
  const me = useMePerson()
  const online = useOnline().find((o) => o.name === name)
  const own = me === name

  if (loading) return <PageSkeleton />
  const person = list.find((p) => p.name === name)
  if (!person) return <EmptyState title="Pessoa não encontrada" action={<Link to="/perfil" className="text-accent">Ver a malta</Link>} />

  return (
    <div className="space-y-5">
      {/* Cabeçalho (como o "phero" do GrindSET & Match) */}
      <Card className="overflow-hidden p-6">
        <div className="absolute -top-24 -right-16 size-64 rounded-full opacity-25 blur-3xl" style={{ background: 'var(--accent)' }} />
        <div className="relative flex items-center gap-5">
          <div className="relative">
            <Avatar name={name} size="xl" className={cn(own && 'ring-2 ring-accent')} />
            {online && <span className="absolute right-1 bottom-1 size-4 rounded-full bg-win ring-4 ring-surface" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold tracking-[0.2em] text-muted uppercase">
              {own ? 'O teu perfil' : 'Perfil'}
              {online && <span className="text-win"> · online {APP_LABEL[online.app] || ''}</span>}
            </div>
            <h1 className="truncate font-display text-4xl font-extrabold tracking-tight">{name}</h1>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {[...person.rogue.map((e) => ['Rogue', e.tag]), ...person.gta.map((e) => ['GTA', e.tag])].map(([app, tag]) => (
                <Badge key={app + tag}>{app}: {tag}</Badge>
              ))}
            </div>
          </div>
        </div>
        {own && (
          <Button variant="ghost" size="sm" className="relative mt-4" onClick={openWho}>
            <Repeat className="size-3.5" /> Não és tu? Trocar
          </Button>
        )}
      </Card>

      {person.rogue.length === 0 && person.gta.length === 0 && (
        <EmptyState
          title="Ainda sem jogos"
          description="Não há nenhum gamertag do Rogue ou do GTA ligado a esta pessoa. Liga-os em Ferramentas → Pessoas (em cada app)."
        />
      )}

      {person.rogue.map((e) => (
        <Card key={e.tag} data-app="rogue" className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold">
              <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-fg"><Crosshair className="size-4" /></span>
              Rogue <span className="hidden truncate text-sm font-semibold text-muted sm:inline">{e.tag}</span>
            </div>
            <Link to={`/rogue/jogadores/${encodeURIComponent(e.tag)}`} className="flex shrink-0 items-center gap-1 text-sm font-bold text-accent">
              Detalhe <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Mini label="Ranking" value={e.pos ? `${e.pos}º` : '—'} hint={`de ${e.of}`} />
            <Mini label="Jogos" value={e.player.totalGames} hint={`${e.player.totalWins}V · ${e.player.totalLosses}D`} />
            <Mini label="Win rate" value={`${Math.round(e.player.winRate)}%`} hint={`score ${e.score?.toFixed(1) ?? '—'}`} />
            <Mini label="MVPs" value={e.mvps} hint={e.player.favoriteOperator || '—'} />
          </div>
          {e.form.length > 0 && (
            <div className="mt-4 flex items-center gap-1.5">
              <span className="mr-1 text-xs font-bold text-muted uppercase">Forma</span>
              {e.form.map((h) => (
                <Link
                  key={h.battle.id}
                  to={`/rogue/jogos/${h.battle.id}`}
                  className={cn('relative grid size-7 place-items-center rounded-lg text-[11px] font-extrabold', h.won ? 'bg-win/20 text-win' : 'bg-loss/20 text-loss')}
                >
                  {h.won ? 'V' : 'D'}
                  {h.isMVP && <Crown className="absolute -top-1.5 -right-1 size-3 text-gold" />}
                </Link>
              ))}
            </div>
          )}
        </Card>
      ))}

      {person.gta.map((e) => (
        <Card key={e.tag} data-app="gta" className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold">
              <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-fg"><Car className="size-4" /></span>
              GTA <span className="hidden truncate text-sm font-semibold text-muted sm:inline">{e.tag}</span>
            </div>
            <Link to="/gta/classificacao" className="flex shrink-0 items-center gap-1 text-sm font-bold text-accent">
              Ranking <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Mini label="Classificação" value={`${e.pos}º`} hint={`de ${e.of}`} />
            <Mini label="Pontos" value={e.player.stats.totalPoints} hint={`${e.player.stats.races} corridas`} />
            <Mini label="PPR" value={e.player.ppr.toFixed(2)} hint="pontos/corrida" />
            <Mini label="Campeonatos" value={e.player.championships} hint={`${e.player.stats.wins} vitórias`} />
          </div>
        </Card>
      ))}
    </div>
  )
}

function Mini({ label, value, hint }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-3 py-3">
      <div className="text-[10px] font-bold tracking-wider text-muted uppercase">{label}</div>
      <div className="font-display text-xl font-extrabold tabular">{value}</div>
      <div className="truncate text-[11px] text-subtle">{hint}</div>
    </div>
  )
}
