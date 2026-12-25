import { useMemo } from 'react'
import { useRogueData } from '../../apps/rogue-tracker/data'
import { useGtaData } from '../../apps/gta/data'
import { calculatePlayerRanking, countPlayerMVPs, playerHistory } from '../../apps/rogue-tracker/utils/stats'
import { computeIndividualRanking, sortIndividual } from '../../apps/gta/utils/stats'
import { personOf, usePeople } from '../../lib/people'

/** Números de cada pessoa juntando as contas de Rogue e GTA. */
export function usePeopleStats() {
  const people = usePeople()
  const rogue = useRogueData()
  const gta = useGtaData()

  return useMemo(() => {
    const rogueRanking = calculatePlayerRanking({ players: rogue.players, battles: rogue.battles, mvpIndex: rogue.mvpIndex, minGames: 1, viewMode: 'round' })
    const gtaRanking = sortIndividual(computeIndividualRanking(gta.players, gta.races), 'total')

    const byPerson = new Map(people.people.map((name) => [name, { name, rogue: [], gta: [] }]))
    const unlinked = { rogue: [], gta: [] }

    rogue.players.forEach((p) => {
      const person = personOf(people, 'rogue', p.name)
      const pos = rogueRanking.findIndex((r) => r.name === p.name) + 1
      const entry = {
        tag: p.name,
        player: p,
        pos,
        of: rogueRanking.length,
        score: rogueRanking[pos - 1]?.score,
        mvps: countPlayerMVPs(rogue.mvpIndex, p.name),
        form: playerHistory(rogue.battles, rogue.mvpIndex, p.name).slice(0, 5),
      }
      if (person && byPerson.has(person)) byPerson.get(person).rogue.push(entry)
      else if (person) byPerson.set(person, { name: person, rogue: [entry], gta: [] })
      else unlinked.rogue.push(p.name)
    })

    gtaRanking.forEach((p, i) => {
      const person = personOf(people, 'gta', p.name)
      const entry = { tag: p.name, player: p, pos: i + 1, of: gtaRanking.length }
      if (person && byPerson.has(person)) byPerson.get(person).gta.push(entry)
      else if (person) byPerson.set(person, { name: person, rogue: [], gta: [entry] })
      else unlinked.gta.push(p.name)
    })

    return { list: [...byPerson.values()], unlinked, loading: rogue.loading || gta.loading }
  }, [people, rogue, gta])
}
