// window.playtakLobby: what server.js still needs from the lobby store, and what it tells it.
// Deleted once accepting, watching and logging in move to Vue.
import type {Pinia}from 'pinia';
import {useLobbyStore}from '../features/lobby/store.ts';
import {connection}from '../shared/connection/connection.ts';

// the old scripts' globals this reaches
declare const server: {
	acceptseek(id: number): void;
	removeseek(): void;
	observegame(game: unknown): void;
	challengePlayer(player: string): void;
	messagePlayer(player: string): void;
};
declare function getPlayersRating(player: string): Promise<number | null>;

declare global{
	interface Window{playtakLobby: ReturnType<typeof makeBridge>}
}

export function installLobbyBridge(pinia: Pinia){
	window.playtakLobby = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const lobby = useLobbyStore(pinia);
	lobby.connect({
		rating: (player) => getPlayersRating(player),
		acceptSeek: (id) => server.acceptseek(id),
		removeSeek: () => server.removeseek(),
		observe: (game) => server.observegame(game),
		challenge: (player) => server.challengePlayer(player),
		message: (player) => server.messagePlayer(player)
	});
	lobby.listen(connection);
	return {
		get seeks(){return lobby.seeks;},
		get games(){return lobby.games;},
		get seeksChangedAt(){return lobby.seeksChangedAt;},
		setMe(name: string | null){lobby.me = name ?? '';},
		setMyRating(rating: number){lobby.myRating = rating || 0;}
	};
}
