import { collection, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './config';

// Coleção de batalhas no Firestore (fonte de verdade de todas as estatísticas)
const BATTLES_COLLECTION = 'battles';

const battlesQuery = () => query(collection(db, BATTLES_COLLECTION), orderBy('createdAt', 'desc'));
const toList = (snapshot) => snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

// Obter todas as batalhas (mais recentes primeiro)
export const getBattles = async () => toList(await getDocs(battlesQuery()));

// Escutar mudanças em tempo real. onError recebe falhas de rede/permissões.
export const subscribeToBattles = (callback, onError) =>
  onSnapshot(battlesQuery(), (snapshot) => callback(toList(snapshot)), (error) => {
    console.error('Erro ao ler batalhas:', error);
    onError?.(error);
  });

// Escritas: ver ./mutations.js (atómicas, recalculam os jogadores)
