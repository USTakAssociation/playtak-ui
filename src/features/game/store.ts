// The game on the board, as the panel shows it.
import {defineStore}from 'pinia';
import {computed, ref}from 'vue';
import type {Color, Opening}from './tak-game.ts';

// an undo or draw: none yet, open, asked by you, or by them
export type Request = '' | 'open' | 'mine' | 'theirs';

// a ply as written; `ply` counts from 0
export interface Ply{ply: number; text: string}

export interface GameData{
	id: number;
	opponent: string | null;
	my_color: Color;
	is_my_move: boolean;
	size: number;
	// seconds per player
	time: number | null;
	// seconds per move, or n times that when it scales with the move number
	increment: number | null;
	incrementScales: boolean;
	// in half flats
	komi: number;
	pieces: number;
	capstones: number;
	unrated: boolean | number;
	tournament: boolean | number;
	opening: Opening | string;
	// extra time, in seconds, once this move is reached
	triggerMove: number;
	timeAmount: number;
	bot: number;
	is_scratch: boolean;
	observing: boolean;
	// plies played, the first (a TPS can start later), and the one shown
	move_count: number;
	move_start: number;
	move_shown: number;
	result: string;
	// final top flats, white then black, without komi
	flatCount?: [number, number];
	// the game has ended and play cannot continue
	is_game_end: boolean;
	// connection lost mid-game: locked until the server has it again
	awaiting_reconnect: boolean;
	// this game's chat room, its latest move label, and the last one written to chat
	chatRoom: string | null;
	lastMoveLabel: string | null;
	lastShownMoveLabel: string | null;
}

export function defaultGameData(): GameData{
	return {
		id: 0, opponent: null, my_color: 'white', is_my_move: false,
		size: 5, time: null, increment: null, incrementScales: false,
		komi: 0, pieces: 21, capstones: 1, unrated: false, tournament: false, opening: 'swap',
		triggerMove: 0, timeAmount: 0, bot: 0,
		is_scratch: true, observing: false,
		move_count: 0, move_start: 0, move_shown: 0,
		result: '', is_game_end: false, awaiting_reconnect: false,
		chatRoom: null, lastMoveLabel: null, lastShownMoveLabel: null
	};
}

// the server's last clocks in ms, and when (performance.now())
export interface ServerClock{white: number; black: number; at: number}

// the next tick, and whether the hurry sound played
let ticking: ReturnType<typeof setTimeout> | null = null;
let hurried = false;

export const useGameStore = defineStore('game', () => {
	const data = ref(defaultGameData());
	// your last online game's rules and players, as it started: for its rematch
	const lastGame = ref<GameData | null>(null);
	// from game start to its first clock, while the server replays the moves so far
	const loadingHistory = ref(false);
	const names = ref<Record<Color, string>>({white: 'You', black: 'You'});
	// yours in your own game, black otherwise
	const bottom = ref<Color>('black');
	// milliseconds left, as last drawn, and whether a low clock shows in red
	const clocks = ref<Record<Color, number>>({white: 0, black: 0});
	const serverClock = ref<ServerClock | null>(null);
	// the clock is counting down: between the first move and the end, until stopped
	const running = ref(false);
	const hurry = ref<Record<Color, boolean>>({white: false, black: false});
	// each ply as written, then the result
	const plies = ref<Ply[]>([]);
	const ended = ref('');
	// after a game, the button that brings back the game over box
	const gameOverButton = ref(false);
	// the game over box: the result, shown bold (null for none), and how the game ended
	const gameOverResult = ref<string | null>(null);
	const gameOverText = ref('');
	// its Request Rematch: shown after a game against a person, off once asked
	const rematchShown = ref(false);
	const rematchDisabled = ref(false);
	// your seek is out: the New Game dialog shows Remove Seek
	const seekOut = ref(false);
	const undo = ref<Request>('');
	const draw = ref<Request>('');

	const toMove = computed<Color>(() => data.value.move_count % 2 === 0 ? 'white' : 'black');
	const top = computed<Color>(() => bottom.value === 'white' ? 'black' : 'white');
	// one seek (or rematch) at a time, and none while you play
	const createDisabled = computed(() => seekOut.value || (!data.value.is_scratch && !data.value.observing && !data.value.is_game_end));
	// always on a scratch board, never while watching or reconnecting
	const myMove = computed(() => {
		if(data.value.is_scratch){return true;}
		if(data.value.observing || data.value.awaiting_reconnect){return false;}
		return toMove.value === data.value.my_color;
	});

	function resetData(){
		data.value = defaultGameData();
		serverClock.value = null;
	}
	// a name left out stays as it is
	function setNames(white?: string, black?: string){
		if(white !== undefined){names.value.white = white;}
		if(black !== undefined){names.value.black = black;}
	}
	// `ply` counts from 0; a TPS start is written "load" at the ply before it
	function notate(ply: number, text: string){
		plies.value.push({ply, text});
	}
	// removes the last ply and any result; returns whether there was one
	function unnotate(){
		const was = Boolean(ended.value);
		ended.value = '';
		plies.value.pop();
		return was;
	}
	function clearNotation(){
		plies.value = [];
		ended.value = '';
	}
	// below ten seconds a clock shows in red, unless noHurry
	function setClocks(white: number, black: number, noHurry = false){
		clocks.value = {white, black};
		hurry.value = {white: !noHurry && white <= 10000, black: !noHurry && black <= 10000};
	}
	// a Time message: the server's clocks, counted down from now
	function clockFromServer(white: number, black: number){
		serverClock.value = {white, black, at: performance.now()};
		runClock();
	}
	// the server's clocks, less the time since on the side to move
	function clocksNow(): Record<Color, number> | null{
		const last = serverClock.value;
		if(!last){return null;}
		const now = {white: last.white, black: last.black};
		if(data.value.move_count > 0 && !data.value.is_game_end){
			now[toMove.value] = Math.max(now[toMove.value] - (performance.now() - last.at), 0);
		}
		return now;
	}
	// draws the clocks and ticks on; the server runs them only between the first move and the end
	function runClock(){
		const now = clocksNow();
		if(!now){return;}
		setClocks(now.white, now.black);
		if(data.value.move_count === 0 || data.value.is_game_end){
			stopClock();
			return;
		}
		const left = now[toMove.value];
		if(left <= 10000 && myMove.value && !hurried){
			hurried = true;
			const sound = document.getElementById('hurry-sound') as HTMLAudioElement | null;
			if(sound){
				sound.currentTime = 0;
				void sound.play().catch(() => {});
			}
		}
		if(!myMove.value){hurried = false;}
		if(ticking !== null){clearTimeout(ticking);}
		// at zero nothing changes until the server says
		ticking = setTimeout(() => runClock(), left > 0 ? ((left - 1) % 100) + 1 : 100);
		running.value = true;
	}
	function stopClock(){
		if(ticking !== null){clearTimeout(ticking);}
		ticking = null;
		running.value = false;
	}

	return {
		data, lastGame, loadingHistory, names, bottom, clocks, serverClock, running, hurry, plies, ended, gameOverButton, gameOverResult, gameOverText,
		rematchShown, rematchDisabled, seekOut, undo, draw,
		toMove, top, myMove, createDisabled,
		resetData, setNames, notate, unnotate, clearNotation, setClocks, clockFromServer, clocksNow, runClock, stopClock
	};
});
