// The lobby: the seeks you can accept, the games you can watch and who is online, as the server
// announces them. An entry is listed once its players' ratings have loaded.
import {defineStore}from 'pinia';
import type {Connection}from '../../shared/connection/connection.ts';
import {useSessionStore}from '../session/store.ts';
import type {GameInfo, Seek}from '../../shared/protocol/protocol.ts';

export interface ListedSeek extends Seek{
	// null when the lookup failed, 0 for a guest or an unrated player
	rating: number | null;
}

export interface ListedGame extends GameInfo{
	whiteRating: number | null;
	blackRating: number | null;
}

// what the lobby needs from the rest of the client
export interface LobbyLink{
	rating(player: string): Promise<number | null>;
	acceptSeek(id: number): void;
	removeSeek(): void;
	observe(game: GameInfo): void;
	challenge(player: string): void;
	message(player: string): void;
}

let link: LobbyLink = {rating: async() => 0, acceptSeek(){}, removeSeek(){}, observe(){}, challenge(){}, message(){}};

const lower = (name: string | null) => (name ?? '').toLowerCase();

export const useLobbyStore = defineStore('lobby', {
	state: () => ({
		seeks: [] as ListedSeek[],
		games: [] as ListedGame[],
		players: [] as string[],
		// ids announced whose ratings are still loading; dropped when removed meanwhile
		waitingSeeks: new Set<number>(),
		waitingGames: new Set<number>(),
		// when the seek list last changed, so a click on a row that just moved is not taken
		seeksChangedAt: 0
	}),
	getters: {
		// players' seeks open to you, or yours, strongest first; then bots'
		shownSeeks(state){
			const me = lower(useSessionStore().name);
			const key = (s: ListedSeek) => `${s.player.toLowerCase()} ${s.player}`;
			return state.seeks
				.filter((s) => !s.opponent || lower(s.opponent) === me || s.player.toLowerCase() === me)
				.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (key(a) > key(b) ? 1 : -1));
		},
		playerSeeks(): ListedSeek[]{
			return this.shownSeeks.filter((s) => !s.bot);
		},
		botSeeks(): ListedSeek[]{
			return this.shownSeeks.filter((s) => s.bot);
		},
		// a seek aimed at you, or one of yours aimed at someone
		hasPrivateSeek(): boolean{
			return this.shownSeeks.some((s) => s.opponent);
		},
		// the rating others are compared with
		ratingToCompare: () => {
			const {name, rating}= useSessionStore();
			return (name && rating) || 1000;
		}
	},
	actions: {
		connect(l: LobbyLink){
			link = l;
		},
		listen(connection: Pick<Connection, 'onEvent' | 'onClose'>){
			connection.onEvent((ev) => {
				if(ev.type === 'seekAdded'){void this.addSeek(ev.seek);}
				else if(ev.type === 'seekRemoved'){this.removeSeek(ev.id);}
				else if(ev.type === 'gameListAdd'){void this.addGame(ev.game);}
				else if(ev.type === 'gameListRemove'){this.removeGame(ev.id);}
				else if(ev.type === 'onlinePlayers'){this.players = ev.players;}
			});
			connection.onClose(() => this.clear());
		},
		async addSeek(seek: Seek){
			this.waitingSeeks.add(seek.id);
			const rating = await link.rating(seek.player);
			if(!this.waitingSeeks.delete(seek.id)){return;}
			this.seeks.push({...seek, rating});
			this.seeksChangedAt = Date.now();
		},
		removeSeek(id: number){
			this.waitingSeeks.delete(id);
			this.seeks = this.seeks.filter((s) => s.id !== id);
			this.seeksChangedAt = Date.now();
		},
		// one player's rating at a time, as the old client asked
		async addGame(game: GameInfo){
			this.waitingGames.add(game.id);
			const whiteRating = await link.rating(game.white);
			const blackRating = await link.rating(game.black);
			if(!this.waitingGames.delete(game.id)){return;}
			this.games.push({...game, whiteRating, blackRating});
		},
		removeGame(id: number){
			this.waitingGames.delete(id);
			this.games = this.games.filter((g) => g.id !== id);
		},
		clear(){
			this.seeks = [];
			this.games = [];
			this.players = [];
			this.waitingSeeks.clear();
			this.waitingGames.clear();
			this.seeksChangedAt = Date.now();
		},
		acceptSeek: (id: number) => link.acceptSeek(id),
		withdrawSeek: () => link.removeSeek(),
		observe: (game: GameInfo) => link.observe(game),
		challenge: (player: string) => link.challenge(player),
		message: (player: string) => link.message(player)
	}
});
