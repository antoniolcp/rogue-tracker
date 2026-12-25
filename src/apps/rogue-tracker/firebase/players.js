import { collection, getDocs } from 'firebase/firestore';
import { db } from './config';

// Documentos `players/{nome}`: cópia das estatísticas calculadas a partir das batalhas,
// mantida em sincronia por ./mutations.js. As páginas do Rogue Tracker já não os leem
// (calculam tudo das batalhas); servem outras apps (ex.: Chins Olimpics) e a ferramenta
// de sincronização.
const PLAYERS_COLLECTION = 'players';

export const getPlayers = async () => {
  const snapshot = await getDocs(collection(db, PLAYERS_COLLECTION));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
};
