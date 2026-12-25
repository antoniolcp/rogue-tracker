import { Link } from 'react-router-dom'
import { BarChart3, Camera, Crosshair, Home, ListOrdered, Map, Medal, Plus, Swords, Trophy, Users, Wrench } from 'lucide-react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui'
import { RogueDataProvider, useRogueData } from './data'

const nav = [
  { to: '/rogue', label: 'Início', icon: Home, end: true },
  { to: '/rogue/jogos', label: 'Jogos', icon: ListOrdered },
  { to: '/rogue/ranking', label: 'Ranking', icon: Trophy },
  { to: '/rogue/jogadores', label: 'Jogadores', icon: BarChart3 },
  { to: '/rogue/operadores', label: 'Operadores', icon: Crosshair },
  { to: '/rogue/mapas', label: 'Mapas', icon: Map },
  { to: '/rogue/equipa', label: 'Equipa', icon: Users },
  { to: '/rogue/comparar', label: '1v1', icon: Swords },
  { to: '/rogue/recordes', label: 'Recordes', icon: Medal },
  { to: '/rogue/ferramentas', label: 'Ferramentas', icon: Wrench },
]

const dock = {
  items: [nav[0], nav[1], nav[2]],
  action: { to: '/rogue/nova', label: 'Tirar foto ao fim do jogo', icon: Camera, capture: 'rogue' },
}

function Shell() {
  const { error } = useRogueData()
  return (
    <AppShell
      app="rogue"
      nav={nav}
      dock={dock}
      error={error}
      brand={
        <>
          <span className="grid size-10 place-items-center rounded-2xl bg-accent font-display text-base font-extrabold text-accent-fg shadow-[0_6px_20px_-4px_var(--accent)]">
            R
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <strong className="font-display text-[15px] font-extrabold tracking-tight">
              Rogue <span className="text-gradient">Tracker</span>
            </strong>
            <small className="text-xs font-medium text-muted">Los Chinelos · Strikeout</small>
          </span>
        </>
      }
      cta={
        <Button as={Link} to="/rogue/nova" variant="primary">
          <Plus className="size-4" /> Nova batalha
        </Button>
      }
      footer={<p>Rogue Tracker · Los Chinelos — feito para jogadores, por jogadores.</p>}
    />
  )
}

export default function RogueLayout() {
  return (
    <RogueDataProvider>
      <Shell />
    </RogueDataProvider>
  )
}
