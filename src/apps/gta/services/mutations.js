// Escritas do GTA. Cada operação é UM writeBatch (tudo ou nada): já não ficam campeonatos
// vazios quando uma gravação falha a meio. As estatísticas dos pilotos (`stats`) são
// recalculadas a partir das corridas e gravadas no mesmo batch.

import { Timestamp, doc, writeBatch } from 'firebase/firestore';
import { db, playersRef, playlistsRef, racesRef } from './firebase';
import { computeGtaStats } from '../utils/stats';

const statsFor = (races, playerIds) => {
  const all = computeGtaStats(races);
  return [...new Set(playerIds)].map((id) => [id, all.get(id) || { wins: 0, totalPoints: 0, races: 0 }]);
};

const norm = (s) => (s || '').trim().toLowerCase();

/** Encontra o piloto por nome exato (sem maiúsculas/espaços). Nada de "contém": evita trocas. */
export const matchPlayer = (players, name) => players.find((p) => norm(p.name) === norm(name)) || null;

/**
 * Grava um campeonato completo.
 * rows: [{ playerId?, playerName, races: [pontos…], color }]
 * Devolve o id do campeonato.
 */
export async function saveChampionship({ name, rows, numRaces, by }, players, races) {
  if (!rows.length) throw new Error('Sem resultados para gravar.');
  if (rows.length * numRaces + rows.length * 2 + 2 > 480) throw new Error('Campeonato demasiado grande para uma só gravação.');

  const batch = writeBatch(db);
  const now = Timestamp.now();

  // 1. Pilotos: reaproveita os existentes (nome exato) e cria os novos — sem duplicados
  const resolved = [];
  const created = new Map();
  rows.forEach((row) => {
    const playerName = row.playerName.trim();
    const existing = row.playerId ? players.find((p) => p.id === row.playerId) : matchPlayer(players, playerName);
    if (existing) {
      resolved.push({ ...row, playerId: existing.id, playerName: existing.name });
      return;
    }
    let ref = created.get(norm(playerName));
    if (!ref) {
      ref = doc(playersRef);
      created.set(norm(playerName), ref);
      batch.set(ref, { name: playerName, teamId: null, stats: { wins: 0, totalPoints: 0, races: 0 }, createdAt: now });
    }
    resolved.push({ ...row, playerId: ref.id, playerName });
  });

  // 2. Campeonato
  const playlistRef = doc(playlistsRef);
  const totals = resolved.map((r) => ({ name: r.playerName, total: r.races.reduce((a, b) => a + (Number(b) || 0), 0) }));
  const winner = totals.reduce((best, t) => (t.total > best.total ? t : best), { name: 'N/A', total: -1 }).name;
  const playlistName = name.trim() || `Campeonato ${new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  batch.set(playlistRef, { name: playlistName, status: 'active', date: now, races: [], raceCount: numRaces, winner, ...(by ? { createdBy: by } : {}) });

  // 3. Corridas (createdAt crescente para manter a ordem C1, C2, …)
  const newRaces = [];
  for (let i = 0; i < numRaces; i++) {
    const results = resolved
      .map((r) => ({ playerId: r.playerId, playerName: r.playerName, points: Number(r.races[i]) || 0, teamColor: r.color || null }))
      .sort((a, b) => b.points - a.points)
      .map((r, idx) => ({ ...r, position: idx + 1 }));
    const raceRef = doc(racesRef);
    const race = { playlistId: playlistRef.id, mapName: `Corrida ${i + 1}`, results, createdAt: Timestamp.fromMillis(now.toMillis() + i) };
    batch.set(raceRef, race);
    newRaces.push({ id: raceRef.id, ...race });
  }

  // 4. Estatísticas recalculadas dos pilotos envolvidos
  statsFor([...races, ...newRaces], resolved.map((r) => r.playerId)).forEach(([id, stats]) => {
    batch.set(doc(playersRef, id), { stats }, { merge: true });
  });

  await batch.commit();
  return playlistRef.id;
}

/** Apaga um campeonato e as suas corridas; recalcula os pilotos afetados. */
export async function deleteChampionship(playlistId, races) {
  const own = races.filter((r) => r.playlistId === playlistId);
  const batch = writeBatch(db);
  own.forEach((r) => batch.delete(doc(racesRef, r.id)));
  batch.delete(doc(playlistsRef, playlistId));
  const ids = own.flatMap((r) => r.results.map((x) => x.playerId)).filter(Boolean);
  statsFor(races.filter((r) => r.playlistId !== playlistId), ids).forEach(([id, stats]) => {
    batch.set(doc(playersRef, id), { stats }, { merge: true });
  });
  await batch.commit();
  return own.length;
}

/** Apaga pilotos sem corridas (ex.: os criados pela antiga "foto simulada"). */
export async function deleteUnusedPlayers(playerIds, races) {
  const used = new Set(races.flatMap((r) => r.results.map((x) => x.playerId)));
  const safe = playerIds.filter((id) => !used.has(id));
  if (!safe.length) return 0;
  const batch = writeBatch(db);
  safe.forEach((id) => batch.delete(doc(playersRef, id)));
  await batch.commit();
  return safe.length;
}

/** Junta dois pilotos (mesma pessoa com dois registos): as corridas passam para `keepId`. */
export async function mergeGtaPlayers(keepId, removeId, players, races) {
  const keep = players.find((p) => p.id === keepId);
  if (!keep || keepId === removeId) throw new Error('Pilotos inválidos.');
  const touched = races.filter((r) => r.results.some((x) => x.playerId === removeId));
  if (touched.length > 450) throw new Error('Demasiadas corridas para uma só operação.');
  const fix = (results) => results.map((x) => (x.playerId === removeId ? { ...x, playerId: keepId, playerName: keep.name } : x));
  const after = races.map((r) => (touched.includes(r) ? { ...r, results: fix(r.results) } : r));
  const batch = writeBatch(db);
  touched.forEach((r) => batch.update(doc(racesRef, r.id), { results: fix(r.results) }));
  batch.delete(doc(playersRef, removeId));
  statsFor(after, [keepId]).forEach(([id, stats]) => batch.set(doc(playersRef, id), { stats }, { merge: true }));
  await batch.commit();
  return touched.length;
}
