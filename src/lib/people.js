// A malta, como no GrindSET & Match e no GrindSetHub: pessoas reais, cada uma com os seus
// gamertags em cada jogo. Os nomes e ligações de base estão aqui; ligações novas (gamertags
// que aparecem depois, por exemplo numa foto) ficam no Firestore em `hub_settings/people`
// e são partilhadas por todos.

import { useSyncExternalStore } from 'react'

// Mesma lista do GrindSET & Match / GrindSetHub + quem só joga Rogue/GTA
export const BASE_PEOPLE = [
  'Santos', 'Duda', 'Martim', 'Sarra', 'Gama', 'Bucha', 'Gomes', 'Barrosa', 'Pinto', 'Bujas', 'Rocha', 'Santi',
  'Thomaz', 'Tony', 'Cellos', 'Gonçalo', 'Fausto', 'Kiko', 'Vasco',
  'Figuito', 'Benny', 'Ventura', 'Paisana', 'Sogalho', 'Tiago', 'David', 'Tintolas', 'Reis',
]

// gamertag -> pessoa (confirmado pelo Tony)
const BASE_LINKS = {
  rogue: {
    BARROSA10: 'Barrosa',
    antoniolamycp9: 'Tony',
    'fifagomesg-19': 'Gomes',
    franciscomrfe: 'Figuito',
    Andre_santinho: 'Santi',
    Gametti: 'Gama',
    Benny_Fuego: 'Benny',
    martim1087: 'Martim',
    miguel_paisana: 'Paisana',
    Duarte_Sogalho: 'Sogalho',
    tiagofranca6: 'Tiago',
    duartealmeida8: 'Duda',
    DiogoFrancxssco: 'Ventura',
    pedro_jl76: 'Pinto',
    mrobalo10: 'Tintolas',
    AREIS77: 'Reis',
  },
  gta: {
    BARROSA10: 'Barrosa',
    antoniolamycp9: 'Tony',
    'fifagomesg-19': 'Gomes',
    franciscomrfe: 'Figuito',
    Andre_santinho: 'Santi',
    Gametti: 'Gama',
    Benny_Fuego: 'Benny',
    juveleo1979: 'Ventura',
    martim1087: 'Martim',
    miguel_paisana: 'Paisana',
    Duarte_Sogalho: 'Sogalho',
    tiagofranca6: 'Tiago',
    duartealmeida8: 'Duda',
    pedro_jl76: 'Pinto',
    'TheRealSantana-': 'David',
    AREIS77: 'Reis',
  },
}

// ---------------------------------------------------------------------------
// Store partilhado (uma subscrição para toda a app)
// ---------------------------------------------------------------------------

const lower = (s) => (s || '').trim().toLowerCase()

let remote = { links: { rogue: {}, gta: {} }, extra: [] }
let snapshot = build()
const listeners = new Set()
let started = false

function build() {
  const links = {}
  for (const app of ['rogue', 'gta']) {
    const merged = { ...BASE_LINKS[app], ...(remote.links?.[app] || {}) }
    links[app] = new Map(Object.entries(merged).filter(([, p]) => p).map(([tag, p]) => [lower(tag), p]))
  }
  const people = [...new Set([...BASE_PEOPLE, ...(remote.extra || [])])].sort((a, b) => a.localeCompare(b, 'pt'))
  // Quem tem jogos = quem tem pelo menos um gamertag ligado (Rogue ou GTA)
  const active = [...new Set([...links.rogue.values(), ...links.gta.values()])].sort((a, b) => a.localeCompare(b, 'pt'))
  return { links, people, active }
}

function emit() {
  snapshot = build()
  listeners.forEach((l) => l())
}

async function start() {
  if (started) return
  started = true
  try {
    const [{ doc, onSnapshot }, { db }] = await Promise.all([import('firebase/firestore'), import('../apps/rogue-tracker/firebase/config')])
    onSnapshot(
      doc(db, 'hub_settings', 'people'),
      (snap) => {
        const d = snap.data() || {}
        remote = { links: { rogue: d.rogue || {}, gta: d.gta || {} }, extra: d.extra || [] }
        emit()
      },
      () => {},
    )
  } catch {
    // sem Firestore: ficam as ligações de base
  }
}

const subscribe = (cb) => {
  listeners.add(cb)
  start()
  return () => listeners.delete(cb)
}

/** { people: [todos], active: [quem tem jogos], links: { rogue: Map(tag→pessoa), gta: Map } } — em tempo real. */
export function usePeople() {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
}

/** Pessoa dona de um gamertag ('' se ainda não está ligado). */
export const personOf = (people, app, tag) => people.links[app]?.get(lower(tag)) || ''

/** Gamertags de uma pessoa num jogo (entre os que existem nos dados). */
export const tagsOf = (people, app, person, knownTags = []) =>
  knownTags.filter((t) => people.links[app]?.get(lower(t)) === person)

/** Liga (ou desliga, com person = '') um gamertag a uma pessoa, para todos. */
export async function linkTag(app, tag, person) {
  const [{ doc, setDoc }, { db }] = await Promise.all([import('firebase/firestore'), import('../apps/rogue-tracker/firebase/config')])
  const isNew = person && !snapshot.people.includes(person)
  await setDoc(
    doc(db, 'hub_settings', 'people'),
    { [app]: { [tag]: person || null }, ...(isNew ? { extra: [...(remote.extra || []), person] } : {}) },
    { merge: true },
  )
}

/** Acrescenta uma pessoa nova à lista partilhada. */
export async function addPerson(name) {
  const clean = name.trim()
  if (!clean || snapshot.people.some((p) => lower(p) === lower(clean))) return
  const [{ doc, setDoc }, { db }] = await Promise.all([import('firebase/firestore'), import('../apps/rogue-tracker/firebase/config')])
  await setDoc(doc(db, 'hub_settings', 'people'), { extra: [...(remote.extra || []), clean] }, { merge: true })
}
