import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { m as motion } from 'motion/react'
import {
  ArrowRight, BarChart3, Camera, Crosshair, Gamepad2, ListOrdered, Map, Medal, Swords, Trophy, Users,
} from 'lucide-react'
import { Avatar, Button, Card, PlayerName, Rank, Skeleton, StatTile, WinRate, useDisplayName } from '../../../components/ui'
import { SectionTitle } from '../../../components/ui/PageHeader'
import { useRogueData } from '../data'
import { GameCard } from '../components/GameCard'
import { MyCard } from '../components/MyCard'
import { calculateGeneralMapStats, calculatePlayerRanking } from '../utils/stats'

const features = [
  { to: 'jogos', title: 'Lista de Jogos', desc: 'Histórico completo com MVP de cada partida', icon: ListOrdered },
  { to: 'ranking', title: 'Rankings', desc: 'Score geral e por métrica, por ronda ou jogo', icon: Trophy },
  { to: 'jogadores', title: 'Estatísticas', desc: 'Perfil detalhado e evolução de cada jogador', icon: BarChart3 },
  { to: 'operadores', title: 'Operadores', desc: 'Quem rende mais com cada operador', icon: Crosshair },
  { to: 'mapas', title: 'Análise por Mapa', desc: 'Melhores e piores mapas de cada um', icon: Map },
  { to: 'equipa', title: 'Gestão de Equipa', desc: 'Duplas, equipas, rivalidades e sorteio', icon: Users },
  { to: 'comparar', title: 'Comparação 1v1', desc: 'Frente a frente entre dois jogadores', icon: Swords },
  { to: 'recordes', title: 'Recordes', desc: 'As melhores performances de sempre', icon: Medal },
]

export default function RogueHome() {
  const { battles, players, mvpIndex, loading } = useRogueData()
  const display = useDisplayName('rogue')

  const ranking = useMemo(
    () => calculatePlayerRanking({ players, battles, mvpIndex, minGames: 1, viewMode: 'round' }).slice(0, 5),
    [players, battles, mvpIndex],
  )
  const topMap = useMemo(() => calculateGeneralMapStats(battles).find((m) => m.map !== 'Unknown'), [battles])
  const totalRounds = battles.reduce((s, b) => s + (b.team1Rounds || 0) + (b.team2Rounds || 0), 0)

  return (
    <div className="space-y-10 md:space-y-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] border border-line bg-surface px-6 py-10 md:px-12 md:py-16">
        <div className="relative max-w-xl">
          <div className="mb-5 inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/[0.05] px-3 py-1 text-xs font-semibold tracking-wider text-muted uppercase ring-1 ring-line">
            <Gamepad2 className="size-3.5" /> Los Chinelos · Strikeout 4v4
          </div>
          <h1 className="animate-rise font-display text-5xl leading-[0.95] font-bold tracking-tight md:text-7xl">
            Rogue
            <br />
            <span className="text-gradient">Tracker</span>
          </h1>
          <p className="animate-fade-up [animation-delay:100ms] mt-5 max-w-md text-lg text-muted">
            Cada down, cada revive, cada derrota humilhante — tira uma foto ao scoreboard e fica registado.
          </p>
          <div className="mt-8 flex animate-fade-up [animation-delay:150ms] flex-wrap gap-3">
            <Button as={Link} to="/rogue/nova" variant="primary" size="lg">
              <Camera className="size-5" /> Foto do fim do jogo
            </Button>
            <Button as={Link} to="/rogue/ranking" variant="outline" size="lg">
              Ver ranking <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>

      </section>

      <MyCard />

      {/* Quick stats */}
      <section>
        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile index={0} label="Jogos" value={battles.length} hint={`${totalRounds} rondas jogadas`} icon={Gamepad2} />
            <StatTile index={1} label="Jogadores" value={players.length} icon={Users} />
            <StatTile index={2} label="Mapa favorito" value={topMap?.map || '—'} hint={topMap ? `${topMap.totalGames} jogos` : undefined} icon={Map} />
            <StatTile index={3} label="Líder" value={ranking[0] ? display(ranking[0].name) : '—'} hint={ranking[0] ? `Score ${ranking[0].score.toFixed(1)}` : undefined} icon={Trophy} tone="accent" />
          </div>
        )}
      </section>

      {/* Recent + Top */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <SectionTitle
            action={<Link to="/rogue/jogos" className="text-sm text-muted hover:text-fg">Ver todos →</Link>}
          >
            Últimos jogos
          </SectionTitle>
          <div className="space-y-2.5">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[72px]" />)
              : battles.slice(0, 5).map((b) => <GameCard key={b.id} battle={b} mvp={mvpIndex.get(b.id)} />)}
          </div>
        </div>
        <div className="lg:col-span-2">
          <SectionTitle
            action={<Link to="/rogue/ranking" className="text-sm text-muted hover:text-fg">Completo →</Link>}
          >
            Top 5
          </SectionTitle>
          <Card className="divide-y divide-line">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="p-3"><Skeleton className="h-9" /></div>)
              : ranking.map((p, i) => (
                <Link
                  key={p.name}
                  to={`/rogue/jogadores/${encodeURIComponent(p.name)}`}
                  className="flex items-center gap-3 p-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-white/[0.03]">
                  <Rank value={i + 1} />
                  <Avatar name={p.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <PlayerName app="rogue" tag={p.name} showTag={false} className="text-sm" />
                    <div className="text-xs text-muted">{p.totalGames} jogos · <WinRate value={p.winRate} /></div>
                  </div>
                  <span className="font-display text-lg font-bold text-accent tabular">{p.score.toFixed(1)}</span>
                </Link>
              ))}
          </Card>
        </div>
      </section>

      {/* Features */}
      <section>
        <SectionTitle>Explorar</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <motion.div
              key={f.to}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.04 }}
            >
              <Link
                to={`/rogue/${f.to}`}
                className="group block h-full rounded-2xl border border-line bg-surface/70 p-5 transition-all hover:-translate-y-1 hover:border-accent/40 hover:bg-surface-2">
                <div className="mb-4 grid size-10 place-items-center rounded-xl bg-accent/10 text-accent ring-1 ring-accent/20 transition-transform group-hover:scale-110">
                  <f.icon className="size-5" />
                </div>
                <h3 className="font-display font-semibold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted">{f.desc}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  )
}
