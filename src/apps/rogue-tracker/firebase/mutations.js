// Escritas do Rogue Tracker. Cada operação é UM writeBatch: ou grava tudo ou nada.
// A batalha é a fonte de verdade; os documentos `players` são recalculados a partir de
// todas as batalhas e gravados no mesmo batch (ficam sempre coerentes, nunca "à deriva").

import { collection, doc, writeBatch } from 'firebase/firestore';
import { db } from './config';
import { computePlayerStats, playerDocFields } from '../utils/stats';

const BATTLES = 'battles';
const PLAYERS = 'players';

const namesOf = (b) => [...(b.team1 || []), ...(b.team2 || [])].map((p) => p.name).filter(Boolean);

/** Limpa a batalha antes de gravar: números inteiros, nomes sem espaços, resultado coerente. */
export const normalizeBattle = (data) => {
  const clean = (team) =>
    (team || []).map((p) => ({
      id: p.id || `player_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
      name: (p.name || '').trim(),
      operator: p.operator && p.operator !== 'Unknown' ? p.operator : '',
      elims: Math.max(0, parseInt(p.elims) || 0),
      downs: Math.max(0, parseInt(p.downs) || 0),
      assists: Math.max(0, parseInt(p.assists) || 0),
      revives: Math.max(0, parseInt(p.revives) || 0),
      damage: Math.max(0, parseInt(p.damage) || 0),
      captures: Math.max(0, parseInt(p.captures) || 0),
    }));
  const team1Rounds = Math.max(0, Math.min(3, parseInt(data.team1Rounds) || 0));
  const team2Rounds = Math.max(0, Math.min(3, parseInt(data.team2Rounds) || 0));
  return {
    map: data.map,
    mode: 'Strikeout',
    team1: clean(data.team1),
    team2: clean(data.team2),
    team1Rounds,
    team2Rounds,
    result: team1Rounds > team2Rounds ? 'win' : 'loss',
    ...(data.source ? { source: data.source } : {}),
  };
};

/** Recalcula e grava no batch os documentos dos jogadores afetados. */
const writePlayers = (batch, battlesAfter, affected) => {
  const stats = computePlayerStats(battlesAfter);
  const byName = new Map(stats.map((s) => [s.name, s]));
  new Set(affected).forEach((name) => {
    const s = byName.get(name);
    const ref = doc(db, PLAYERS, name);
    if (s) batch.set(ref, playerDocFields(s), { merge: true });
    // jogador ficou sem jogos (ex.: batalha apagada): zera os totais, não apaga o documento
    else batch.set(ref, { totalGames: 0, totalWins: 0, totalLosses: 0, totalRounds: 0, winRate: 0, updatedAt: new Date() }, { merge: true });
  });
};

/** Grava uma batalha nova. `battles` = batalhas atuais (do provider). Devolve o id. */
/** by = pessoa que registou ("Quem és?"). */
export async function saveBattle(data, battles, { by } = {}) {
  const battle = normalizeBattle(data);
  const ref = doc(collection(db, BATTLES));
  const now = new Date();
  const full = { ...battle, date: now.toISOString().split('T')[0], createdAt: now, updatedAt: now, ...(by ? { createdBy: by } : {}) };
  const batch = writeBatch(db);
  batch.set(ref, full);
  writePlayers(batch, [{ id: ref.id, ...full }, ...battles], namesOf(full));
  await batch.commit();
  return ref.id;
}

/** Edita uma batalha existente (mantém a data original). */
export async function updateBattle(id, data, battles, { by } = {}) {
  const old = battles.find((b) => b.id === id);
  if (!old) throw new Error('Jogo não encontrado.');
  const battle = normalizeBattle(data);
  const updated = { ...old, ...battle, updatedAt: new Date(), ...(by ? { updatedBy: by } : {}) };
  const batch = writeBatch(db);
  const { id: _id, ...docData } = updated;
  batch.set(doc(db, BATTLES, id), docData);
  writePlayers(batch, battles.map((b) => (b.id === id ? updated : b)), [...namesOf(old), ...namesOf(updated)]);
  await batch.commit();
}

/** Apaga uma batalha. Devolve os dados para permitir "Anular". */
export async function deleteBattle(id, battles) {
  const old = battles.find((b) => b.id === id);
  if (!old) throw new Error('Jogo não encontrado.');
  const batch = writeBatch(db);
  batch.delete(doc(db, BATTLES, id));
  writePlayers(batch, battles.filter((b) => b.id !== id), namesOf(old));
  await batch.commit();
  return old;
}

/** Repõe uma batalha apagada com o mesmo id e data (usado pelo "Anular"). */
export async function restoreBattle(old, battles) {
  const { id, ...docData } = old;
  const batch = writeBatch(db);
  batch.set(doc(db, BATTLES, id), docData);
  writePlayers(batch, [old, ...battles.filter((b) => b.id !== id)], namesOf(old));
  await batch.commit();
}

/** Reescreve os documentos de TODOS os jogadores a partir das batalhas (corrige desvios antigos). */
export async function syncAllPlayers(battles, playerDocNames = []) {
  const batch = writeBatch(db);
  writePlayers(batch, battles, [...computePlayerStats(battles).map((s) => s.name), ...playerDocNames]);
  await batch.commit();
}

/**
 * Renomeia um jogador em todas as batalhas (ou junta duas contas da mesma pessoa).
 * Atómico: batalhas + documento antigo apagado + documento novo recalculado.
 */
export async function renamePlayer(oldName, newName, battles) {
  const from = oldName.trim();
  const to = newName.trim();
  if (!from || !to || from === to) throw new Error('Nomes inválidos.');
  const touched = battles.filter((b) => namesOf(b).includes(from));
  if (touched.length > 450) throw new Error('Demasiados jogos para uma só operação.');
  const rename = (team) => (team || []).map((p) => (p.name === from ? { ...p, name: to } : p));
  const after = battles.map((b) => (touched.includes(b) ? { ...b, team1: rename(b.team1), team2: rename(b.team2) } : b));
  const clash = after.find((b) => new Set(namesOf(b)).size !== namesOf(b).length);
  if (clash) throw new Error(`"${from}" e "${to}" jogaram no mesmo jogo (${clash.map || 'sem mapa'}) — não são a mesma pessoa.`);

  const batch = writeBatch(db);
  touched.forEach((b) => {
    batch.update(doc(db, BATTLES, b.id), { team1: rename(b.team1), team2: rename(b.team2), updatedAt: new Date() });
  });
  batch.delete(doc(db, PLAYERS, from));
  writePlayers(batch, after, [to]);
  await batch.commit();
  return touched.length;
}
