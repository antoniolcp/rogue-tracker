import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const GtaDataContext = createContext(null)

const toList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }))

/** Subscrição em tempo real a pilotos, campeonatos e corridas. */
export function GtaDataProvider({ children }) {
  const [players, setPlayers] = useState(null)
  const [playlists, setPlaylists] = useState(null)
  const [races, setRaces] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Firebase importado de forma assíncrona: a página renderiza já, os dados chegam a seguir.
    let cancelled = false
    const unsubs = []
    Promise.all([import('firebase/firestore'), import('./services/firebase')]).then(
      ([{ onSnapshot }, { playersRef, playlistsRef, racesRef }]) => {
        if (cancelled) return
        const onError = (e) => {
          console.error('Erro ao ler dados do GTA:', e)
          setError(e)
        }
        unsubs.push(
          onSnapshot(playersRef, (s) => setPlayers(toList(s)), onError),
          onSnapshot(playlistsRef, (s) => setPlaylists(toList(s).sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0))), onError),
          onSnapshot(racesRef, (s) => setRaces(toList(s)), onError),
        )
      },
    ).catch(setError)
    return () => {
      cancelled = true
      unsubs.forEach((u) => u())
    }
  }, [])

  const value = useMemo(
    () => ({
      players: players || [],
      playlists: playlists || [],
      races: races || [],
      loading: (players === null || playlists === null || races === null) && !error,
      error,
    }),
    [players, playlists, races, error],
  )

  return <GtaDataContext.Provider value={value}>{children}</GtaDataContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGtaData() {
  const ctx = useContext(GtaDataContext)
  if (!ctx) throw new Error('useGtaData must be used inside <GtaDataProvider>')
  return ctx
}
