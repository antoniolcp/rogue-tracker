import { playersRef, teamsRef, playlistsRef, racesRef, getDocs, deleteDoc, doc } from './firebase';

// Leituras pontuais e a ferramenta de reset. As escritas normais estão em ./mutations.js.
export const gtaService = {
    async getPlayers() {
        const snapshot = await getDocs(playersRef);
        return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    },

    async resetDatabase() {
        const deleteCollection = async (ref) => {
            const snapshot = await getDocs(ref);
            await Promise.all(snapshot.docs.map(d => deleteDoc(doc(ref, d.id))));
        };
        await Promise.all([
            deleteCollection(playersRef),
            deleteCollection(teamsRef),
            deleteCollection(playlistsRef),
            deleteCollection(racesRef),
        ]);
        localStorage.removeItem('gta_hub_rivalries');
        return true;
    },
};
