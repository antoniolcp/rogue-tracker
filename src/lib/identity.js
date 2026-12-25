// "Quem és?" — como no GrindSET & Match: cada um escolhe o seu nome real uma vez (fica no
// telemóvel) e vale para o Hub inteiro. Em cada jogo, "eu" = os gamertags ligados a essa pessoa.

import { useSyncExternalStore } from 'react'
import { BASE_PEOPLE, personOf, tagsOf, usePeople } from './people'

const KEY = 'lc_me'

/** Quem vê as Ferramentas (manutenção dos dados). */
export const ADMIN = 'Tony'
const listeners = new Set()

const read = () => {
  try {
    const v = localStorage.getItem(KEY)
    if (v) return v
    // Migração: antes escolhia-se o gamertag em cada app
    for (const app of ['rogue', 'gta']) {
      const tag = localStorage.getItem(`lc_me_${app}`)
      if (!tag) continue
      const person = personOf({ links: { [app]: new Map(Object.entries(LEGACY[app] || {})) } }, app, tag.toLowerCase())
      if (person) {
        localStorage.setItem(KEY, person)
        return person
      }
    }
    return ''
  } catch {
    return ''
  }
}

// Só para a migração acima (as ligações completas vivem em people.js)
const LEGACY = {
  rogue: { antoniolamycp9: 'Tony', barrosa10: 'Barrosa', 'fifagomesg-19': 'Gomes', franciscomrfe: 'Figuito', andre_santinho: 'Santi', gametti: 'Gama', benny_fuego: 'Benny', martim1087: 'Martim', miguel_paisana: 'Paisana', duarte_sogalho: 'Sogalho', tiagofranca6: 'Tiago', duartealmeida8: 'Duda', diogofrancxssco: 'Ventura', pedro_jl76: 'Pinto' },
  gta: { juveleo1979: 'Ventura', 'therealsantana-': 'David' },
}
LEGACY.gta = { ...LEGACY.rogue, ...LEGACY.gta }

export function setMe(person) {
  try {
    if (person) localStorage.setItem(KEY, person)
    else localStorage.removeItem(KEY)
    localStorage.removeItem('lc_me_rogue')
    localStorage.removeItem('lc_me_gta')
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
  listeners.forEach((l) => l())
}

const subscribe = (cb) => {
  listeners.add(cb)
  const onStorage = (e) => e.key === KEY && cb()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

/** Nome real de quem está a usar a app ('' se ainda não escolheu). */
export function useMePerson() {
  return useSyncExternalStore(subscribe, read, () => '')
}

/** true se quem está a usar a app é o administrador (vê as Ferramentas). */
export function useIsAdmin() {
  return useMePerson() === ADMIN
}

/**
 * Gamertag de quem está a usar a app neste jogo ('' se não tiver).
 * knownTags: gamertags que existem nos dados (para escolher o certo quando há vários).
 */
export function useMe(app, knownTags) {
  const person = useMePerson()
  const people = usePeople()
  if (!person || !app) return ''
  if (knownTags?.length) return tagsOf(people, app, person, knownTags)[0] || ''
  for (const [tag, p] of people.links[app] || []) if (p === person) return tag
  return ''
}

/** Função "este gamertag é meu?" (todas as contas da pessoa, sem maiúsculas). */
export function useIsMe(app) {
  const person = useMePerson()
  const people = usePeople()
  return (tag) => !!person && personOf(people, app, tag) === person
}

export { BASE_PEOPLE }

/** Abre a folha "Quem és?" (o AppShell e o Hub estão à escuta). */
export function openWho() {
  window.dispatchEvent(new Event('lc:who'))
}
