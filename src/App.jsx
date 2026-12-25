import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ConfirmProvider } from './components/ui/Confirm'
import { PageSkeleton } from './components/ui/Skeleton'
import { loaders } from './lib/routes'
import Hub from './Hub'

const RogueLayout = lazy(loaders.rogueLayout)
const RogueHome = lazy(loaders.rogueHome)
const AddBattle = lazy(loaders.addBattle)
const Games = lazy(loaders.games)
const GameDetail = lazy(loaders.gameDetail)
const Ranking = lazy(loaders.ranking)
const Players = lazy(loaders.players)
const PlayerDetail = lazy(loaders.playerDetail)
const Operators = lazy(loaders.operators)
const Maps = lazy(loaders.maps)
const Team = lazy(loaders.team)
const Compare = lazy(loaders.compare)
const Records = lazy(loaders.records)
const RogueTools = lazy(loaders.rogueTools)

const GtaLayout = lazy(loaders.gtaLayout)
const GtaHome = lazy(loaders.gtaHome)
const GtaRanking = lazy(loaders.gtaRanking)
const Championships = lazy(loaders.championships)
const ChampionshipDetail = lazy(loaders.championshipDetail)
const GtaTeams = lazy(loaders.gtaTeams)
const NewRace = lazy(loaders.newRace)
const GtaTools = lazy(loaders.gtaTools)

const ChinsOlimpics = lazy(loaders.olimpics)
const ProfilesLayout = lazy(loaders.profilesLayout)
const Profiles = lazy(loaders.profiles)
const Profile = lazy(loaders.profile)

// Toaster (sonner) só é preciso depois da primeira interação: carregado quando o browser estiver livre.
const Toaster = lazy(() => import('sonner').then((m) => ({ default: m.Toaster })))

function Fallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-24 md:px-6">
      <PageSkeleton />
    </div>
  )
}

function IdleToaster() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1200))
    const id = idle(() => setReady(true), { timeout: 3000 })
    return () => (window.cancelIdleCallback || clearTimeout)(id)
  }, [])
  if (!ready) return null
  return (
    <Suspense fallback={null}>
      <Toaster theme="dark" position="bottom-right" richColors closeButton mobileOffset={{ bottom: "7rem" }} toastOptions={{ className: "font-sans" }} />
    </Suspense>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ConfirmProvider>
            <Suspense fallback={<Fallback />}>
              <Routes>
                <Route path="/" element={<Hub />} />

                <Route path="/rogue" element={<RogueLayout />}>
                  <Route index element={<RogueHome />} />
                  <Route path="nova" element={<AddBattle />} />
                  <Route path="jogos" element={<Games />} />
                  <Route path="jogos/:id" element={<GameDetail />} />
                  <Route path="jogos/:id/editar" element={<AddBattle />} />
                  <Route path="ranking" element={<Ranking />} />
                  <Route path="jogadores" element={<Players />} />
                  <Route path="jogadores/:name" element={<PlayerDetail />} />
                  <Route path="operadores" element={<Operators />} />
                  <Route path="mapas" element={<Maps />} />
                  <Route path="equipa" element={<Team />} />
                  <Route path="comparar" element={<Compare />} />
                  <Route path="recordes" element={<Records />} />
                  <Route path="ferramentas" element={<RogueTools />} />
                </Route>

                <Route path="/gta" element={<GtaLayout />}>
                  <Route index element={<GtaHome />} />
                  <Route path="nova" element={<NewRace />} />
                  <Route path="classificacao" element={<GtaRanking />} />
                  <Route path="campeonatos" element={<Championships />} />
                  <Route path="campeonatos/:id" element={<ChampionshipDetail />} />
                  <Route path="equipas" element={<GtaTeams />} />
                  <Route path="ferramentas" element={<GtaTools />} />
                </Route>

                <Route path="/olimpics" element={<ChinsOlimpics />} />
                <Route path="/perfil" element={<ProfilesLayout />}>
                  <Route index element={<Profiles />} />
                  <Route path=":nome" element={<Profile />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <IdleToaster />
      </ConfirmProvider>
    </BrowserRouter>
  )
}
