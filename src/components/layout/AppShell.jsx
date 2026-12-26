import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { m as motion } from 'motion/react'
import { Grip, LayoutGrid, UserRound } from 'lucide-react'
import { Backdrop } from './Backdrop'
import { MotionProvider } from './MotionProvider'
import { WhoSheet } from './WhoSheet'
import { OnlinePill } from './OnlinePill'
import { PageSkeleton } from '../ui/Skeleton'
import { Avatar } from '../ui/Avatar'
import { Sheet } from '../ui/Sheet'
import { cn } from '../../lib/cn'
import { ADMIN, useMePerson } from '../../lib/identity'
import { usePresenceBeat } from '../../lib/presence'
import { prefetchApp, prefetchProps } from '../../lib/routes'
import { pushCapture } from '../../lib/captureQueue'

/**
 * Esqueleto de cada app, no estilo FantasyPL / GrindSetHub:
 * - cabeçalho fixo com risca em gradiente, marca e botão "Quem és?"
 * - no computador: navegação no cabeçalho
 * - no telemóvel: barra de navegação em baixo com o botão principal (câmara) ao centro
 *
 * nav:  [{ to, label, icon, end?, adminOnly? }] — todas as secções (adminOnly: só o administrador vê)
 * dock: { items: [4 itens de nav], action: { to, label, icon, capture? } }
 *       capture = 'rogue' | 'gta': o botão deixa tirar uma foto ou escolher da galeria e a página trata-a
 */
export function AppShell({ app, brand, nav: allNav, dock, cta, footer, error }) {
  const location = useLocation()
  const me = useMePerson()
  const nav = allNav.filter((item) => !item.adminOnly || me === ADMIN)
  const navigate = useNavigate()
  usePresenceBeat(app)
  const [whoOpen, setWhoOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  // Outras páginas podem pedir para abrir o "Quem és?" (openWho)
  useEffect(() => {
    const open = () => setWhoOpen(true)
    window.addEventListener('lc:who', open)
    return () => window.removeEventListener('lc:who', open)
  }, [])

  // Quando o browser estiver livre, descarrega o código das outras páginas da app
  useEffect(() => {
    prefetchApp(app)
  }, [app])

  // Cada navegação começa no topo da página e fecha a folha "Mais"
  useEffect(() => {
    window.scrollTo(0, 0)
    setMoreOpen(false)
  }, [location.pathname])

  // Primeira visita: pergunta "Quem és?" (uma vez por sessão)
  useEffect(() => {
    if (me) return
    const flag = 'lc_who_asked'
    try {
      if (sessionStorage.getItem(flag)) return
      sessionStorage.setItem(flag, '1')
    } catch {
      return
    }
    const t = setTimeout(() => setWhoOpen(true), 900)
    return () => clearTimeout(t)
  }, [me])

  return (
    <MotionProvider>
      <div data-app={app} className="relative min-h-dvh">
        <Backdrop />

        <header className="sticky top-0 z-40 bg-bg/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:px-6">
            <Link
              to="/"
              title="Los Chinelos Hub"
              className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-muted ring-1 ring-line transition-colors hover:text-fg hover:ring-line-strong"
            >
              <LayoutGrid className="size-[18px]" />
            </Link>
            <Link to={`/${app}`} {...prefetchProps(`/${app}`)} className="flex min-w-0 shrink-0 items-center gap-2.5">
              {brand}
            </Link>

            <nav className="no-scrollbar ml-3 hidden flex-1 items-center gap-1 overflow-x-auto xl:flex">
              {nav.map((item) => (
                <NavItem key={item.to} {...item} />
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-2 xl:ml-0">
              <div className="hidden md:block">{cta}</div>
              <OnlinePill />
              <button
                type="button"
                onClick={() => (me ? navigate(`/perfil/${encodeURIComponent(me)}`) : setWhoOpen(true))}
                aria-label={me ? `O teu perfil (${me})` : 'Quem és?'}
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white/[0.06] text-fg ring-1 ring-line-strong transition-colors hover:bg-white/10"
              >
                {me ? <Avatar name={me} size="sm" className="ring-2 ring-accent" /> : <UserRound className="size-[18px]" />}
              </button>
            </div>
          </div>
          <div className="h-px bg-accent/50" />
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 pb-dock md:px-6 md:py-10 md:pb-10">
          {error && (
            <div role="alert" className="mb-6 rounded-2xl border border-loss/30 bg-loss/10 p-4 text-sm text-loss">
              Não foi possível carregar os dados ({error.code || error.message}). Verifica a ligação — o que já estava em cache continua visível.
            </div>
          )}
          <div key={location.pathname} className="animate-rise [animation-duration:0.35s]">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </main>

        {footer && (
          <footer className="mx-auto hidden max-w-7xl border-t border-line px-4 py-8 text-sm text-subtle md:block md:px-6">
            {footer}
          </footer>
        )}

        {/* Barra de navegação de baixo (telemóvel), como a "dock" do FantasyPL */}
        {dock && (
          <nav
            aria-label="Secções"
            className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden"
          >
            <div className="mx-auto flex max-w-md items-center justify-between rounded-[26px] border border-line-strong bg-surface/90 px-2 py-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
              {dock.items.slice(0, 2).map((item) => (
                <DockItem key={item.to} {...item} />
              ))}
              {dock.action.capture ? (
                // Um toque: o telemóvel pergunta "Tirar foto" ou "Galeria"; a foto segue para a página que a lê e grava
                <label
                  {...prefetchProps(dock.action.to)}
                  aria-label={dock.action.label}
                  className="-mt-7 grid size-16 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-accent-fg ring-4 ring-bg transition-transform active:scale-95"
                >
                  <dock.action.icon className="size-7" />
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = [...e.target.files]
                      e.target.value = ''
                      if (!files.length) return
                      pushCapture(dock.action.capture, files)
                      if (location.pathname !== dock.action.to) navigate(dock.action.to)
                    }}
                  />
                </label>
              ) : (
                <Link
                  to={dock.action.to}
                  {...prefetchProps(dock.action.to)}
                  aria-label={dock.action.label}
                  className="-mt-7 grid size-16 shrink-0 place-items-center rounded-full bg-accent text-accent-fg ring-4 ring-bg transition-transform active:scale-95"
                >
                  <dock.action.icon className="size-7" />
                </Link>
              )}
              {dock.items.slice(2, 3).map((item) => (
                <DockItem key={item.to} {...item} />
              ))}
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className="flex w-16 cursor-pointer flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-muted"
              >
                <Grip className="size-5" />
                Mais
              </button>
            </div>
          </nav>
        )}

        <Sheet open={moreOpen} onOpenChange={setMoreOpen} title="Secções">
          <div className="grid grid-cols-3 gap-2">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                {...prefetchProps(to)}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-2 rounded-[20px] border px-2 py-4 text-center text-xs font-bold transition-colors',
                    isActive ? 'border-accent/60 bg-accent/12 text-fg' : 'border-line bg-white/[0.04] text-muted hover:text-fg',
                  )
                }
              >
                <Icon className="size-5" />
                {label}
              </NavLink>
            ))}
          </div>
        </Sheet>

        <WhoSheet open={whoOpen} onOpenChange={setWhoOpen} />
      </div>
    </MotionProvider>
  )
}

function NavItem({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      {...prefetchProps(to)}
      className={({ isActive }) =>
        cn(
          'relative flex h-9 shrink-0 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold whitespace-nowrap transition-colors 2xl:px-3',
          isActive ? 'text-fg' : 'text-muted hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-0 rounded-xl bg-white/[0.08] ring-1 ring-line-strong"
              transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }}
            />
          )}
          {Icon && <Icon className={cn('relative hidden size-4 2xl:block', isActive && 'text-accent')} />}
          <span className="relative">{label}</span>
        </>
      )}
    </NavLink>
  )
}

function DockItem({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      {...prefetchProps(to)}
      className={({ isActive }) =>
        cn(
          'flex w-16 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold transition-colors',
          isActive ? 'text-fg' : 'text-muted',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-5', isActive && 'text-accent')} />
          {label}
        </>
      )}
    </NavLink>
  )
}
