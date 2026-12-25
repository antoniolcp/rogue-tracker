// Loaders de cada página (code-splitting) + prefetch para navegação instantânea.

/**
 * Se um deploy novo saiu enquanto a app estava aberta, os ficheiros antigos já não existem
 * e o import falha. Recarrega a página uma vez (como o ChunkReload do GrindSetHub).
 */
const safe = (load) => () =>
  load().catch((error) => {
    const flag = 'lc_chunk_reload'
    try {
      if (!sessionStorage.getItem(flag)) {
        sessionStorage.setItem(flag, '1')
        window.location.reload()
        return new Promise(() => {})
      }
    } catch {
      // sem sessionStorage: segue para o erro
    }
    throw error
  })

const raw = {
  rogueLayout: () => import('../apps/rogue-tracker/RogueLayout'),
  rogueHome: () => import('../apps/rogue-tracker/pages/Home'),
  addBattle: () => import('../apps/rogue-tracker/pages/AddBattle'),
  games: () => import('../apps/rogue-tracker/pages/Games'),
  gameDetail: () => import('../apps/rogue-tracker/pages/GameDetail'),
  ranking: () => import('../apps/rogue-tracker/pages/Ranking'),
  players: () => import('../apps/rogue-tracker/pages/Players'),
  playerDetail: () => import('../apps/rogue-tracker/pages/PlayerDetail'),
  operators: () => import('../apps/rogue-tracker/pages/Operators'),
  maps: () => import('../apps/rogue-tracker/pages/Maps'),
  team: () => import('../apps/rogue-tracker/pages/Team'),
  compare: () => import('../apps/rogue-tracker/pages/Compare'),
  records: () => import('../apps/rogue-tracker/pages/Records'),
  rogueTools: () => import('../apps/rogue-tracker/pages/Tools'),

  gtaLayout: () => import('../apps/gta/GtaLayout'),
  gtaHome: () => import('../apps/gta/pages/Home'),
  gtaRanking: () => import('../apps/gta/pages/Ranking'),
  championships: () => import('../apps/gta/pages/Championships'),
  championshipDetail: () => import('../apps/gta/pages/ChampionshipDetail'),
  gtaTeams: () => import('../apps/gta/pages/Teams'),
  newRace: () => import('../apps/gta/pages/NewRace'),
  gtaTools: () => import('../apps/gta/pages/Tools'),

  olimpics: () => import('../apps/chins-olimpics/ChinsOlimpics'),

  profilesLayout: () => import('../pages/perfil/ProfilesLayout'),
  profiles: () => import('../pages/perfil/Profiles'),
  profile: () => import('../pages/perfil/Profile'),

  // SDK do Firebase + módulos de dados (descarregados em paralelo com o código da página)
  rogueFirebase: () => Promise.all([import('../apps/rogue-tracker/firebase/battles'), import('../apps/rogue-tracker/firebase/players')]),
  gtaFirebase: () => Promise.all([import('firebase/firestore'), import('../apps/gta/services/firebase')]),
}

export const loaders = Object.fromEntries(Object.entries(raw).map(([k, load]) => [k, safe(load)]))

// Carregou bem: permite um novo recarregamento automático no próximo deploy
try {
  setTimeout(() => sessionStorage.removeItem('lc_chunk_reload'), 10000)
} catch {
  // ignorar
}

// Caminho -> loaders a pré-carregar
const byPath = [
  [/^\/rogue\/nova/, ['rogueLayout', 'addBattle']],
  [/^\/rogue\/jogos\/.+\/editar/, ['rogueLayout', 'addBattle']],
  [/^\/rogue\/ferramentas/, ['rogueLayout', 'rogueTools']],
  [/^\/rogue\/jogos\/./, ['rogueLayout', 'gameDetail']],
  [/^\/rogue\/jogos/, ['rogueLayout', 'games']],
  [/^\/rogue\/ranking/, ['rogueLayout', 'ranking']],
  [/^\/rogue\/jogadores\/./, ['rogueLayout', 'playerDetail']],
  [/^\/rogue\/jogadores/, ['rogueLayout', 'players']],
  [/^\/rogue\/operadores/, ['rogueLayout', 'operators']],
  [/^\/rogue\/mapas/, ['rogueLayout', 'maps']],
  [/^\/rogue\/equipa/, ['rogueLayout', 'team']],
  [/^\/rogue\/comparar/, ['rogueLayout', 'compare']],
  [/^\/rogue\/recordes/, ['rogueLayout', 'records']],
  [/^\/rogue/, ['rogueLayout', 'rogueHome']],
  [/^\/gta\/nova/, ['gtaLayout', 'newRace']],
  [/^\/gta\/classificacao/, ['gtaLayout', 'gtaRanking']],
  [/^\/gta\/campeonatos\/./, ['gtaLayout', 'championshipDetail']],
  [/^\/gta\/campeonatos/, ['gtaLayout', 'championships']],
  [/^\/gta\/equipas/, ['gtaLayout', 'gtaTeams']],
  [/^\/gta\/ferramentas/, ['gtaLayout', 'gtaTools']],
  [/^\/gta/, ['gtaLayout', 'gtaHome']],
  [/^\/olimpics/, ['olimpics']],
  [/^\/perfil\/./, ['profilesLayout', 'profile']],
  [/^\/perfil/, ['profilesLayout', 'profiles']],
]

const done = new Set()

const run = (keys) =>
  keys.forEach((k) => {
    if (done.has(k)) return
    done.add(k)
    loaders[k]().catch(() => done.delete(k))
  })

/**
 * Pré-carrega o código de uma rota (hover/focus/touch num link).
 * withData: também o SDK do Firebase. No arranque é false para não competir
 * pela rede com o código da primeira pintura (o provider pede-o logo a seguir).
 */
export function prefetchPath(path, { withData = true } = {}) {
  const hit = byPath.find(([re]) => re.test(path))
  if (!hit) return
  run(hit[1])
  if (!withData) return
  if (path.startsWith('/rogue')) run(['rogueFirebase'])
  if (path.startsWith('/gta')) run(['gtaFirebase'])
}

/** Pré-carrega todas as páginas de uma app quando o browser estiver livre. */
export function prefetchApp(app) {
  const keys = Object.keys(loaders).filter((k) =>
    app === 'rogue'
      ? ['rogueHome', 'addBattle', 'games', 'gameDetail', 'ranking', 'players', 'playerDetail', 'operators', 'maps', 'team', 'compare', 'records', 'rogueTools'].includes(k)
      : ['gtaHome', 'gtaRanking', 'championships', 'championshipDetail', 'gtaTeams', 'newRace', 'gtaTools'].includes(k),
  )
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500))
  idle(() => run(keys), { timeout: 4000 })
}

/** Props para um <Link>/<NavLink> que fazem prefetch da página de destino. */
export const prefetchProps = (to) => ({
  onMouseEnter: () => prefetchPath(to),
  onFocus: () => prefetchPath(to),
  onTouchStart: () => prefetchPath(to),
})
