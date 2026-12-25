import { Link } from 'react-router-dom'
import { Camera, Flag, Home, Plus, Trophy, Users, Wrench } from 'lucide-react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui'
import { GtaDataProvider, useGtaData } from './data'

const nav = [
  { to: '/gta', label: 'Início', icon: Home, end: true },
  { to: '/gta/classificacao', label: 'Classificação', icon: Trophy },
  { to: '/gta/campeonatos', label: 'Campeonatos', icon: Flag },
  { to: '/gta/equipas', label: 'Equipas', icon: Users },
  { to: '/gta/ferramentas', label: 'Ferramentas', icon: Wrench },
]

const dock = {
  items: [nav[0], { ...nav[1], label: 'Ranking' }, { ...nav[2], label: 'Corridas' }],
  action: { to: '/gta/nova', label: 'Tirar foto aos resultados', icon: Camera, capture: 'gta' },
}

function Shell() {
  const { error } = useGtaData()

  return (
    <AppShell
      app="gta"
      nav={nav}
      dock={dock}
      error={error}
      brand={
        <>
          <span className="grid size-10 place-items-center rounded-2xl bg-app-grad font-display text-[11px] font-black text-accent-fg shadow-[0_6px_20px_-4px_var(--accent)]">
            GTA
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <strong className="font-display text-[15px] font-extrabold tracking-tight">
              Los Chinelos <span className="text-gradient">Racing</span>
            </strong>
            <small className="text-xs font-medium text-muted">Corridas e campeonatos</small>
          </span>
        </>
      }
      cta={
        <Button as={Link} to="/gta/nova" variant="primary">
          <Plus className="size-4" /> Nova corrida
        </Button>
      }
      footer={<p>Los Chinelos GTA — Wasted but happy.</p>}
    />
  )
}

export default function GtaLayout() {
  return (
    <GtaDataProvider>
      <Shell />
    </GtaDataProvider>
  )
}
