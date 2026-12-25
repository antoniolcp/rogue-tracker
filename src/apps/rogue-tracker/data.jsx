import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { buildMvpIndex, computePlayerStats } from './utils/stats'

const RogueDataContext = createContext(null)

/**
 * Subscreve as batalhas uma única vez para todas as páginas do Rogue Tracker.
 * Os jogadores (totais, médias, melhores) são calculados a partir das batalhas:
 * os números batem sempre certo com a lista de jogos, mesmo depois de apagar/editar.
 */
export function RogueDataProvider({ children }) {
  const [battles, setBattles] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    // O SDK do Firebase é importado aqui (e não no topo) para o layout e as páginas
    // aparecerem logo, enquanto os dados chegam em paralelo.
    let cancelled = false
    let unsub = () => {}
    import('./firebase/battles')
      .then(({ subscribeToBattles }) => {
        if (cancelled) return
        unsub = subscribeToBattles(setBattles, setError)
      })
      .catch(setError)
    return () => {
      cancelled = true
      unsub()
    }
  }, [])

  const value = useMemo(() => {
    const b = battles || []
    return {
      battles: b,
      players: computePlayerStats(b),
      mvpIndex: buildMvpIndex(b),
      loading: battles === null && !error,
      error,
    }
  }, [battles, error])

  return <RogueDataContext.Provider value={value}>{children}</RogueDataContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRogueData() {
  const ctx = useContext(RogueDataContext)
  if (!ctx) throw new Error('useRogueData must be used inside <RogueDataProvider>')
  return ctx
}
