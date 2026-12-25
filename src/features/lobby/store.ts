// The lobby: seeks, games to watch and who's online, as the server announces them. Listed once ratings load.
import {defineStore}from 'pinia';
import {computed, ref}from 'vue';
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

export const useLobbyStore = defineStore('lobby', () => {
	const seeks = ref<ListedSeek[]>([]);
	const games = ref<ListedGame[]>([]);
	const players = ref<string[]>([]);
	// announced ids whose ratings are loading; dropped if removed meanwhile
	const waitingSeeks = new Set<number>();
	const waitingGames = new Set<number>();
	// so a click on a row that just moved is ignored
	const seeksChangedAt = ref(0);

	// players' seeks open to you, or yours, strongest first; then bots'
	const shownSeeks = computed(() => {
		const me = lower(useSessionStore().name);
		const key = (s: ListedSeek) => `${s.player.toLowerCase()} ${s.player}`;
		return seeks.value
			.filter((s) => !s.opponent || lower(s.opponent) === me || s.player.toLowerCase() === me)
			.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (key(a) > key(b) ? 1 : -1));
	});
	const playerSeeks = computed(() => shownSeeks.value.filter((s) => !s.bot));
	const botSeeks = computed(() => shownSeeks.value.filter((s) => s.bot));
	// a seek aimed at you, or one of yours aimed at someone
	const hasPrivateSeek = computed(() => shownSeeks.value.some((s) => s.opponent));
	// the rating others are compared with
	const ratingToCompare = computed(() => {
		const {name, rating}= useSessionStore();
		return (name && rating) || 1000;
	});

	function connect(l: LobbyLink){
		link = l;
	}
	function listen(connection: Pick<Connection, 'onEvent' | 'onClose'>){
		connection.onEvent((ev) => {
			if(ev.type === 'seekAdded'){void addSeek(ev.seek);}
			else if(ev.type === 'seekRemoved'){removeSeek(ev.id);}
			else if(ev.type === 'gameListAdd'){void addGame(ev.game);}
			else if(ev.type === 'gameListRemove'){removeGame(ev.id);}
			else if(ev.type === 'onlinePlayers'){players.value = ev.players;}
		});
		connection.onClose(() => clear());
	}
	async function addSeek(seek: Seek){
		waitingSeeks.add(seek.id);
		const rating = await link.rating(seek.player);
		if(!waitingSeeks.delete(seek.id)){return;}
		seeks.value.push({...seek, rating});
		seeksChangedAt.value = Date.now();
	}
	function removeSeek(id: number){
		waitingSeeks.delete(id);
		seeks.value = seeks.value.filter((s) => s.id !== id);
		seeksChangedAt.value = Date.now();
	}
	// one player's rating at a time, as the old client asked
	async function addGame(game: GameInfo){
		waitingGames.add(game.id);
		const whiteRating = await link.rating(game.white);
		const blackRating = await link.rating(game.black);
		if(!waitingGames.delete(game.id)){return;}
		games.value.push({...game, whiteRating, blackRating});
	}
	function removeGame(id: number){
		waitingGames.delete(id);
		games.value = games.value.filter((g) => g.id !== id);
	}
	function clear(){
		seeks.value = [];
		games.value = [];
		players.value = [];
		waitingSeeks.clear();
		waitingGames.clear();
		seeksChangedAt.value = Date.now();
	}

	return {
		seeks, games, players, seeksChangedAt, shownSeeks, playerSeeks, botSeeks, hasPrivateSeek, ratingToCompare,
		connect, listen, addSeek, removeSeek, addGame, removeGame, clear,
		acceptSeek: (id: number) => link.acceptSeek(id),
		withdrawSeek: () => link.removeSeek(),
		observe: (game: GameInfo) => link.observe(game),
		challenge: (player: string) => link.challenge(player),
		message: (player: string) => link.message(player)
	};
});
