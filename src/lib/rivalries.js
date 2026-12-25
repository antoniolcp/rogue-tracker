// Rivalidades partilhadas por toda a malta (antes ficavam só no telemóvel de quem as criou).
// Fonte: documento Firestore `hub_settings/rivalries` = { rogue: [{a, b}], gta: [{a, b}] }.
// O localStorage continua a servir de cache (é o que os geradores de equipas leem de forma síncrona).

import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEYS = { rogue: 'rogue_tracker_rivalries', gta: 'gta_hub_rivalries' }

const pairKey = (a, b) => [a.trim(), b.trim()].sort()

const readLocal = (app) => {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEYS[app]) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

const writeLocal = (app, pairs) => {
  try {
    localStorage.setItem(STORAGE_KEYS[app], JSON.stringify(pairs))
  } catch {
    // modo privado / armazenamento bloqueado: segue só em memória
  }
}

const loadRef = async () => {
  const [{ doc }, { db }] = await Promise.all([import('firebase/firestore'), import('../apps/rogue-tracker/firebase/config')])
  return doc(db, 'hub_settings', 'rivalries')
}

const dedupe = (pairs) => {
  const seen = new Set()
  return pairs.filter(([a, b]) => {
    const k = `${a}|${b}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Lista de rivalidades [[a, b], …] sincronizada em tempo real + ações add/remove. */
export function useSharedRivalries(app) {
  const [pairs, setPairs] = useState(() => readLocal(app))
  const [shared, setShared] = useState(true) // false = sem permissão no Firestore (fica local)

  useEffect(() => {
    let unsub = () => {}
    let cancelled = false
    ;(async () => {
      const [{ onSnapshot, setDoc }, ref] = await Promise.all([import('firebase/firestore'), loadRef()])
      if (cancelled) return
      unsub = onSnapshot(
        ref,
        (snap) => {
          const remote = (snap.data()?.[app] || []).map(({ a, b }) => pairKey(a, b))
          const local = readLocal(app)
          // primeira vez: sobe as rivalidades que só existiam neste telemóvel
          const missing = local.filter(([a, b]) => !remote.some(([x, y]) => x === a && y === b))
          if (missing.length && !snap.metadata.fromCache) {
            setDoc(ref, { [app]: dedupe([...remote, ...missing]).map(([a, b]) => ({ a, b })) }, { merge: true }).catch(() => {})
          }
          const merged = dedupe([...remote, ...missing])
          writeLocal(app, merged)
          setPairs(merged)
        },
        () => setShared(false),
      )
    })().catch(() => setShared(false))
    return () => {
      cancelled = true
      unsub()
    }
  }, [app])

  const persist = useCallback(
    async (next) => {
      writeLocal(app, next)
      setPairs(next)
      try {
        const [{ setDoc }, ref] = await Promise.all([import('firebase/firestore'), loadRef()])
        await setDoc(ref, { [app]: next.map(([a, b]) => ({ a, b })) }, { merge: true })
        return true
      } catch {
        setShared(false)
        return false
      }
    },
    [app],
  )

  /** Devolve false se já existia ou é inválida. */
  const add = useCallback(
    (a, b) => {
      if (!a || !b || a === b) return false
      const [x, y] = pairKey(a, b)
      if (pairs.some(([p, q]) => p === x && q === y)) return false
      persist([...pairs, [x, y]])
      return true
    },
    [pairs, persist],
  )

  const remove = useCallback(
    (a, b) => {
      const [x, y] = pairKey(a, b)
      persist(pairs.filter(([p, q]) => !(p === x && q === y)))
    },
    [pairs, persist],
  )

  return { rivalries: pairs, add, remove, shared }
}
