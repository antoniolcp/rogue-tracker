import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { ArrowLeft, Users } from 'lucide-react'
import { Backdrop } from '../../components/layout/Backdrop'
import { OnlinePill } from '../../components/layout/OnlinePill'
import { WhoSheet } from '../../components/layout/WhoSheet'
import { MotionProvider } from '../../components/layout/MotionProvider'
import { PageSkeleton } from '../../components/ui/Skeleton'
import { RogueDataProvider } from '../../apps/rogue-tracker/data'
import { GtaDataProvider } from '../../apps/gta/data'
import { usePresenceBeat } from '../../lib/presence'

/** Perfis da malta (fora das apps): precisa dos dados do Rogue e do GTA ao mesmo tempo. */
export default function ProfilesLayout() {
  const [whoOpen, setWhoOpen] = useState(false)
  const location = useLocation()
  usePresenceBeat('perfil')

  useEffect(() => {
    const open = () => setWhoOpen(true)
    window.addEventListener('lc:who', open)
    return () => window.removeEventListener('lc:who', open)
  }, [])
  // (bloco com chavetas: em Chrome recente scrollTo devolve uma Promise, que o React trataria como limpeza)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <MotionProvider>
      <RogueDataProvider>
        <GtaDataProvider>
          <div data-app="olimpics" className="relative min-h-dvh">
            <Backdrop />
            <header className="sticky top-0 z-40 bg-bg/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
              <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
                <Link to="/" className="flex items-center gap-1.5 text-sm font-bold text-muted hover:text-fg">
                  <ArrowLeft className="size-4" /> Hub
                </Link>
                <Link to="/perfil" className="ml-2 flex items-center gap-1.5 text-sm font-bold text-muted hover:text-fg">
                  <Users className="size-4" /> Malta
                </Link>
                <div className="ml-auto">
                  <OnlinePill />
                </div>
              </div>
              <div className="h-[2px] bg-app-grad opacity-80" />
            </header>
            <main className="mx-auto max-w-3xl px-4 py-6 pb-12">
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </main>
            <WhoSheet open={whoOpen} onOpenChange={setWhoOpen} />
          </div>
        </GtaDataProvider>
      </RogueDataProvider>
    </MotionProvider>
  )
}
