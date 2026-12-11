// window.playtakLobby: what server.js still needs from the lobby store, and what it tells it.
// Deleted once accepting, watching and logging in move to Vue.
import type {Pinia}from 'pinia';
import {useLobbyStore}from '../features/lobby/store.ts';
import {useSessionStore}from '../features/session/store.ts';
import {fetchRating}from '../shared/ratings.ts';
import {connection}from '../shared/connection/connection.ts';
import {challenge}from '../features/create-game/form.ts';

// the old scripts' globals this reaches
declare const server: {
	acceptseek(id: number): void;
	removeseek(): void;
	observegame(game: unknown): void;
	messagePlayer(player: string): void;
};

declare global{
	interface Window{playtakLobby: ReturnType<typeof makeBridge>}
}

export function installLobbyBridge(pinia: Pinia){
	window.playtakLobby = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const lobby = useLobbyStore(pinia);
	const session = useSessionStore(pinia);
	lobby.connect({
		rating: async(player) => {
			const rating = await fetchRating(player);
			// your own, from your seek, shows in the header too
			if(rating && player === session.name){session.rating = rating;}
			return rating;
		},
		acceptSeek: (id) => server.acceptseek(id),
		removeSeek: () => server.removeseek(),
		observe: (game) => server.observegame(game),
		challenge,
		message: (player) => server.messagePlayer(player)
	});
	lobby.listen(connection);
	return {
		get seeks(){return lobby.seeks;},
		get games(){return lobby.games;},
		get seeksChangedAt(){return lobby.seeksChangedAt;},
	};
}
