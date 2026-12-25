import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Share, Users, X } from 'lucide-react'
import { Backdrop } from './components/layout/Backdrop'
import { prefetchProps } from './lib/routes'
import { openWho, useMePerson } from './lib/identity'
import { usePresenceBeat } from './lib/presence'

// Carregados à parte: o Hub abre só com o essencial (sem Radix/Motion/Firebase no arranque)
const OnlinePill = lazy(() => import('./components/layout/OnlinePill').then((m) => ({ default: m.OnlinePill })))
const WhoSheet = lazy(() => import('./components/layout/WhoSheet').then((m) => ({ default: m.WhoSheet })))
const PillPlaceholder = () => <span className="h-9 w-14 rounded-full bg-white/[0.06] ring-1 ring-white/10" />

const apps = [
  {
    to: '/rogue',
    app: 'rogue',
    name: 'Rogue',
    accent: 'Tracker',
    about: 'Strikeout 4v4: rankings, MVPs, operadores e mapas. Foto ao scoreboard e fica gravado.',
    meta: 'Foto ao monitor no fim do jogo · fica gravado',
    icon: <img src="/stickers/sticker-1.webp" alt="" width={96} height={144} className="h-[130%] w-auto translate-y-3 object-contain" />,
    tile: 'bg-gradient-to-br from-[#f2161d] to-[#7a0a0e]',
  },
  {
    to: '/gta',
    app: 'gta',
    name: 'GTA',
    accent: 'Racing',
    about: 'Campeonatos de corridas, classificação por pontos e equipas equilibradas.',
    meta: 'Fotos dos resultados · pontos por corrida',
    icon: <img src="/stickers/sticker-4.webp" alt="" width={96} height={144} className="h-[125%] w-auto translate-y-3 object-contain" />,
    tile: 'bg-gradient-to-br from-[#5cb531] to-[#1f4a10]',
  },
  {
    to: '/olimpics',
    app: 'olimpics',
    name: 'Chins',
    accent: 'Olimpics',
    about: 'As equipas oficiais das Olimpíadas dos Chinelos.',
    meta: 'Vermelhos contra azuis',
    icon: <img src="/stickers/sticker-6.webp" alt="" width={96} height={144} className="h-[125%] w-auto translate-y-3 object-contain" />,
    tile: 'bg-gradient-to-br from-[#fde047] to-[#f59e0b]',
  },
]

export default function Hub() {
  const me = useMePerson()
  const [whoOpen, setWhoOpen] = useState(false)
  usePresenceBeat('hub')

  useEffect(() => {
    const open = () => setWhoOpen(true)
    window.addEventListener('lc:who', open)
    return () => window.removeEventListener('lc:who', open)
  }, [])

  return (
    <div className="relative min-h-dvh">
      <Backdrop />
      <main className="relative mx-auto max-w-xl px-5 pt-[max(3.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <p className="animate-fade-up text-[11px] font-bold tracking-[0.2em] whitespace-nowrap text-white/40 uppercase sm:text-xs sm:tracking-[0.3em]">Os jogos da malta</p>
          <div className="flex items-center gap-2">
            <Suspense fallback={<PillPlaceholder />}>
              <OnlinePill />
            </Suspense>
            <Link
              to="/perfil"
              {...prefetchProps('/perfil')}
              className="flex h-9 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-xs font-bold text-white/60 ring-1 ring-white/10 hover:text-white"
            >
              <Users className="size-3.5" /> Malta
            </Link>
          </div>
        </div>
        {/* Sem animação de opacidade no título: é o elemento LCP */}
        <h1 className="mt-2 animate-rise font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
          Los Chinelos <span className="text-[#facc15]">Hub</span>
        </h1>
        <p className="mt-3 animate-fade-up text-white/60 [animation-delay:100ms]">
          {me ? (
            <>
              Olá,{' '}
              <Link to={`/perfil/${encodeURIComponent(me)}`} className="font-bold text-white underline-offset-4 hover:underline">
                {me}
              </Link>{' '}
              👋 Escolhe o jogo.
            </>
          ) : (
            <>
              Estatísticas, rivalidades e glória eterna.{' '}
              <button type="button" onClick={openWho} className="cursor-pointer font-bold text-white underline underline-offset-4">
                Quem és?
              </button>
            </>
          )}
        </p>

        <InstallCard />

        <ul className="mt-8 grid gap-4">
          {apps.map((a, i) => (
            <li key={a.to} data-app={a.app} className="animate-fade-up" style={{ animationDelay: `${150 + i * 70}ms` }}>
              <Link
                to={a.to}
                {...prefetchProps(a.to)}
                className="group flex items-center gap-4 rounded-[28px] bg-white/[0.06] p-3.5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition hover:bg-white/[0.1] hover:ring-white/25 active:scale-[0.98]"
              >
                <div className={`grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-[20px] shadow-lg min-[390px]:h-24 min-[390px]:w-24 ${a.tile}`}>
                  {a.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl leading-tight font-extrabold tracking-tight min-[390px]:text-2xl">
                    {a.name} <span className="text-accent">{a.accent}</span>
                  </h2>
                  <p className="mt-1 text-sm leading-snug text-white/60">{a.about}</p>
                  <p className="mt-1.5 text-[11px] font-bold tracking-wider text-white/35 uppercase">{a.meta}</p>
                </div>
                <span className="text-3xl text-white/25 transition group-hover:translate-x-1 group-hover:text-white/60">›</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-12 text-center text-xs text-white/30">© Los Chinelos · Wasted but happy.</p>
      </main>
      {whoOpen && (
        <Suspense fallback={null}>
          <WhoSheet open={whoOpen} onOpenChange={setWhoOpen} />
        </Suspense>
      )}
    </div>
  )
}

/** "Instala no telemóvel" (PWA), como no GrindSetHub. */
function InstallCard() {
  const [prompt, setPrompt] = useState(null)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('lc_install_dismissed') === '1'
    } catch {
      return false
    }
  })
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone)
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (standalone || dismissed || (!prompt && !ios)) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem('lc_install_dismissed', '1')
    } catch {
      // sem armazenamento
    }
  }

  return (
    <div className="mt-6 flex items-center gap-3 rounded-[24px] bg-white/[0.06] p-4 ring-1 ring-white/10">
      <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#facc15] text-[#1a1400]">
        {ios ? <Share className="size-5" /> : <Download className="size-5" />}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-bold">Instala no telemóvel</div>
        <div className="text-white/60">
          {ios ? 'Toca em Partilhar e depois em "Adicionar ao ecrã principal".' : 'Abre como uma app, com a câmara à mão no fim de cada jogo.'}
        </div>
      </div>
      {prompt && (
        <button
          type="button"
          onClick={async () => {
            prompt.prompt()
            await prompt.userChoice
            setPrompt(null)
          }}
          className="cursor-pointer rounded-xl bg-[#facc15] px-3 py-2 text-sm font-extrabold text-[#1a1400]"
        >
          Instalar
        </button>
      )}
      <button type="button" onClick={dismiss} aria-label="Fechar" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-white/40 hover:text-white">
        <X className="size-4" />
      </button>
    </div>
  )
}
