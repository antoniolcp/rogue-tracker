// Caras dos operadores: a app aprende com os vossos jogos.
// O PLACAR só mostra uma carinha do operador (com a skin) ao lado de cada gamertag. Quando um jogo lido de uma
// foto é gravado, a carinha de cada jogador fica guardada com o operador confirmado (`rogue_faces`). Nas fotos
// seguintes, cada carinha nova é comparada com as já guardadas desse jogador.

import { scanImages } from '../../../lib/scan';

const FACE = 72; // px da carinha guardada
const CELL = 96; // px de cada carinha na folha de comparação
const MAX_REFS = 6; // carinhas de referência por jogador
const COLLECTION = 'rogue_faces';

const firestore = () => Promise.all([import('firebase/firestore'), import('../firebase/config')]);
const faceId = (player, operator) => `${encodeURIComponent(player.trim().toLowerCase())}__${operator}`;

const loadImage = async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/**
 * Recorta a carinha de cada jogador a partir dos centros que a leitura devolveu (portraitX/Y, em píxeis da imagem
 * enviada). Devolve [[url|null ×4], [url|null ×4]] ou null se as posições não fizerem sentido.
 */
export async function cropFaces(image, teams) {
  if (!image?.width || !image?.preview) return null;
  const { width, height } = image;
  const points = teams.map((list) =>
    (list || []).slice(0, 4).map((p) => {
      const x = Math.round(p.portraitX || 0);
      const y = Math.round(p.portraitY || 0);
      return x > 0 && y > 0 && x < width && y < height ? { x, y } : null;
    }),
  );

  // Altura de uma linha = distância entre carinhas seguidas da mesma equipa (têm de vir de cima para baixo)
  const gaps = [];
  for (const team of points) {
    for (let i = 1; i < team.length; i++) {
      if (!team[i] || !team[i - 1]) continue;
      const gap = team[i].y - team[i - 1].y;
      if (gap <= 0) return null;
      gaps.push(gap);
    }
  }
  const side = Math.round(median(gaps) * 0.95);
  if (gaps.length < 2 || side < height * 0.02 || side > height * 0.15) return null;
  if (gaps.some((g) => g < side * 0.6 || g > side * 1.6)) return null;

  // As carinhas estão todas na mesma coluna
  const midX = median(points.flat().filter(Boolean).map((p) => p.x));
  const img = await loadImage(image.preview);
  const canvas = document.createElement('canvas');
  canvas.width = FACE;
  canvas.height = FACE;
  const ctx = canvas.getContext('2d');
  const crop = (p) => {
    if (!p || Math.abs(p.x - midX) > side * 0.6) return null;
    ctx.clearRect(0, 0, FACE, FACE);
    ctx.drawImage(img, p.x - side / 2, p.y - side / 2, side, side, 0, 0, FACE, FACE);
    return canvas.toDataURL('image/jpeg', 0.85);
  };
  return points.map((team) => team.map(crop));
}

/** Carinhas guardadas dos jogadores indicados: { nome: [{ operator, image }] } (mais recentes primeiro). */
export async function loadFaces(names) {
  const unique = [...new Set(names.filter(Boolean))];
  if (!unique.length) return {};
  const [{ collection, getDocs, query, where }, { db }] = await firestore();
  const out = {};
  for (let i = 0; i < unique.length; i += 30) {
    const snap = await getDocs(query(collection(db, COLLECTION), where('player', 'in', unique.slice(i, i + 30))));
    snap.forEach((d) => {
      const f = d.data();
      if (f.image && f.operator) (out[f.player] ||= []).push(f);
    });
  }
  for (const list of Object.values(out)) list.sort((a, b) => (b.at || 0) - (a.at || 0));
  return out;
}

/** Folha para o modelo: uma linha por jogador — carinha de hoje (com moldura) e as guardadas, com o operador por baixo. */
async function buildSheet(rows) {
  const LABEL = 22;
  const ROW = CELL + LABEL + 12;
  const LEFT = 36;
  const canvas = document.createElement('canvas');
  canvas.width = LEFT + CELL + 24 + MAX_REFS * (CELL + 8);
  canvas.height = rows.length * ROW + 8;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111214';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textBaseline = 'middle';

  for (const [i, row] of rows.entries()) {
    const top = 8 + i * ROW;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), LEFT / 2, top + CELL / 2);
    ctx.drawImage(await loadImage(row.face), LEFT, top, CELL, CELL);
    ctx.strokeStyle = '#f5a524';
    ctx.lineWidth = 4;
    ctx.strokeRect(LEFT + 2, top + 2, CELL - 4, CELL - 4);
    for (const [j, ref] of row.refs.entries()) {
      const x = LEFT + CELL + 24 + j * (CELL + 8);
      ctx.drawImage(await loadImage(ref.image), x, top, CELL, CELL);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ref.operator, x + CELL / 2, top + CELL + LABEL / 2 + 2, CELL);
    }
  }
  const url = canvas.toDataURL('image/jpeg', 0.9);
  return { data: url.split(',')[1], mediaType: 'image/jpeg', width: canvas.width, height: canvas.height };
}

/**
 * Junta as carinhas aos jogadores do formulário (face) e reconhece o operador de quem já tem carinhas guardadas
 * (opFrom = 'face'). Nunca falha: se algo correr mal, devolve os dados como estavam.
 */
export async function attachFaces(data, scan, image) {
  let crops;
  try {
    crops = await cropFaces(image, [scan.team1, scan.team2]);
  } catch {
    crops = null;
  }
  if (!crops) return data;
  const withFaces = {
    ...data,
    team1: data.team1.map((p, i) => ({ ...p, face: crops[0][i] || null })),
    team2: data.team2.map((p, i) => ({ ...p, face: crops[1][i] || null })),
  };

  try {
    const all = [...withFaces.team1, ...withFaces.team2].filter((p) => p.face);
    const saved = await loadFaces(all.map((p) => p.name));
    const rows = all
      .filter((p) => saved[p.name]?.length)
      .map((p) => ({ id: p.id, player: p.name, face: p.face, refs: saved[p.name].slice(0, MAX_REFS) }));
    if (!rows.length) return withFaces;

    const sheet = await buildSheet(rows);
    const result = await scanImages('faces', [sheet], [], {
      rows: rows.map((r) => ({ player: r.player, candidates: r.refs.map((f) => f.operator) })),
    });
    const found = {};
    for (const m of result.matches || []) {
      const row = rows[m.row - 1];
      if (row && m.operator && row.refs.some((f) => f.operator === m.operator)) found[row.id] = m.operator;
    }
    const apply = (p) => (found[p.id] ? { ...p, operator: found[p.id], opFrom: 'face' } : p);
    return { ...withFaces, team1: withFaces.team1.map(apply), team2: withFaces.team2.map(apply) };
  } catch {
    return withFaces;
  }
}

/** Guarda a carinha de cada jogador com o operador confirmado (substitui a anterior do mesmo operador). */
export async function saveFaces(battle) {
  const players = [...(battle.team1 || []), ...(battle.team2 || [])].filter((p) => p.face && p.operator && p.name?.trim());
  if (!players.length) return;
  const [{ doc, writeBatch }, { db }] = await firestore();
  const batch = writeBatch(db);
  const at = Date.now();
  for (const p of players) {
    batch.set(doc(db, COLLECTION, faceId(p.name, p.operator)), { player: p.name.trim(), operator: p.operator, image: p.face, at });
  }
  await batch.commit();
}
