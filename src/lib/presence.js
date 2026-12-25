// Quem está online (como o contador do GrindSET & Match).
// Cada app aberta escreve `hub_presence/{pessoa}` a cada minuto; "online" = sinal há menos de 2,5 min.
// O Firestore não tem "onDisconnect", por isso ao esconder a app marca-se `away`.

import { useEffect, useSyncExternalStore } from 'react'
import { useMePerson } from './identity'

const ONLINE_MS = 150_000
const BEAT_MS = 60_000

let docs = []
let snapshot = []
let started = false
const listeners = new Set()

const recompute = () => {
  const now = Date.now()
  const next = docs
    .filter((d) => !d.away && d.at && now - d.at < ONLINE_MS)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
  const same = next.length === snapshot.length && next.every((d, i) => d.name === snapshot[i].name && d.app === snapshot[i].app)
  if (!same) {
    snapshot = next
    listeners.forEach((l) => l())
  }
}

const loadFs = () => Promise.all([import('firebase/firestore'), import('../apps/rogue-tracker/firebase/config')])

// Firebase só depois da primeira pintura (não atrasa o Hub nem as páginas)
const whenIdle = () =>
  new Promise((resolve) => (window.requestIdleCallback ? window.requestIdleCallback(resolve, { timeout: 2500 }) : setTimeout(resolve, 1200)))

async function start() {
  if (started) return
  started = true
  try {
    await whenIdle()
    const [{ collection, onSnapshot }, { db }] = await loadFs()
    onSnapshot(
      collection(db, 'hub_presence'),
      (snap) => {
        docs = snap.docs.map((d) => {
          const v = d.data()
          return { name: v.name || d.id, app: v.app || '', away: !!v.away, at: v.at?.toMillis ? v.at.toMillis() : 0 }
        })
        recompute()
      },
      () => {},
    )
    setInterval(recompute, 20_000)
  } catch {
    // sem Firestore: ninguém aparece online
  }
}

const subscribe = (cb) => {
  listeners.add(cb)
  start()
  return () => listeners.delete(cb)
}

/** Pessoas online agora: [{ name, app }] */
export function useOnline() {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
}

/** Envia o sinal "estou aqui" enquanto a app estiver visível. app: 'hub' | 'rogue' | 'gta' | 'olimpics' */
export function usePresenceBeat(app) {
  const me = useMePerson()
  useEffect(() => {
    if (!me) return
    let stopped = false
    const write = async (away = false) => {
      try {
        const [{ doc, setDoc, serverTimestamp }, { db }] = await loadFs()
        if (stopped && !away) return
        await setDoc(doc(db, 'hub_presence', me), { name: me, app, away, at: serverTimestamp() })
      } catch {
        // sem permissão/rede: ignora
      }
    }
    whenIdle().then(() => write())
    const timer = setInterval(() => document.visibilityState === 'visible' && write(), BEAT_MS)
    const onVis = () => write(document.visibilityState !== 'visible')
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [me, app])
}
