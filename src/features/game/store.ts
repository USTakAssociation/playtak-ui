// The game on the board, as the game panel shows it. `data` is the old scripts' gameData: they still
// write it (window.gameData is this object, see src/legacy/game-bridge.ts), and the panel follows.
import {defineStore}from 'pinia';
import type {Color, Opening}from './tak-game.ts';
import type {Ply}from './format.ts';

// where an undo or a draw stands: nothing to ask yet, open to ask, asked by you, or by them
export type Request = '' | 'open' | 'mine' | 'theirs';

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
	// plies played, the first one of this game (a TPS can start later), and the one on the board
	move_count: number;
	move_start: number;
	move_shown: number;
	result: string;
	// the top flats at the end, white then black, without komi: set by ./play.ts and the 2D board
	flatCount?: [number, number];
	// the game has ended and play cannot continue
	is_game_end: boolean;
	// the connection dropped mid-game: locked until the server has the game again
	awaiting_reconnect: boolean;
	// the chat room of this game, the latest move's label, and the last one written into chat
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

// the clocks as the server last gave them, in milliseconds, and when (performance.now())
export interface ServerClock{white: number; black: number; at: number}

// the countdown's next tick, and whether the hurry sound has played for this low clock
let ticking: ReturnType<typeof setTimeout> | null = null;
let hurried = false;

export const useGameStore = defineStore('game', {
	state: () => ({
		data: defaultGameData(),
		names: {white: 'You', black: 'You'} as Record<Color, string>,
		// whose box is at the bottom of the panel: yours in your own game, black otherwise
		bottom: 'black' as Color,
		// milliseconds left, as last drawn, and whether a low clock shows in red
		clocks: {white: 0, black: 0} as Record<Color, number>,
		serverClock: null as ServerClock | null,
		hurry: {white: false, black: false} as Record<Color, boolean>,
		// the move list: each ply as it was written, then the result once the game has ended
		plies: [] as Ply[],
		ended: '',
		// after a game, the button that brings back the game over box
		gameOverButton: false,
		undo: '' as Request,
		draw: '' as Request
	}),
	getters: {
		toMove: (state): Color => state.data.move_count % 2 === 0 ? 'white' : 'black',
		top: (state): Color => state.bottom === 'white' ? 'black' : 'white',
		// whether you may move: always on a scratch board, never while watching or reconnecting
		myMove(state): boolean{
			if(state.data.is_scratch){return true;}
			if(state.data.observing || state.data.awaiting_reconnect){return false;}
			return this.toMove === state.data.my_color;
		}
	},
	actions: {
		// a new game: every field back to its default; returns the object the old scripts use
		resetData(){
			this.data = defaultGameData();
			return this.data;
		},
		// a name left out stays as it is
		setNames(white?: string, black?: string){
			if(white !== undefined){this.names.white = white;}
			if(black !== undefined){this.names.black = black;}
		},
		// `ply` counts from 0; a position loaded from TPS is written "load", at the ply before it
		notate(ply: number, text: string){
			this.plies.push({ply, text});
		},
		// the last ply off the list, and the result if there was one; says whether there was
		unnotate(){
			const ended = Boolean(this.ended);
			this.ended = '';
			this.plies.pop();
			return ended;
		},
		clearNotation(){
			this.plies = [];
			this.ended = '';
		},
		// below ten seconds a clock shows in red, unless noHurry
		setClocks(white: number, black: number, noHurry = false){
			this.clocks = {white, black};
			this.hurry = {white: !noHurry && white <= 10000, black: !noHurry && black <= 10000};
		},
		// a Time message: the server's clocks, counted down from now
		clockFromServer(white: number, black: number){
			this.serverClock = {white, black, at: performance.now()};
			this.runClock();
		},
		// the server's clocks with the time since taken off the side to move, once the game is under way
		clocksNow(): Record<Color, number> | null{
			const last = this.serverClock;
			if(!last){return null;}
			const now = {white: last.white, black: last.black};
			if(this.data.move_count > 0 && !this.data.is_game_end){
				now[this.toMove] = Math.max(now[this.toMove] - (performance.now() - last.at), 0);
			}
			return now;
		},
		// draws the clocks, and ticks on as the side to move's next tenth of a second runs out;
		// the server never runs them before the first move, nor after the end
		runClock(){
			const now = this.clocksNow();
			if(!now){return;}
			this.setClocks(now.white, now.black);
			if(this.data.move_count === 0 || this.data.is_game_end){
				this.stopClock();
				return;
			}
			const left = now[this.toMove];
			if(left <= 10000 && this.myMove && !hurried){
				hurried = true;
				const sound = document.getElementById('hurry-sound') as HTMLAudioElement | null;
				if(sound){
					sound.currentTime = 0;
					void sound.play().catch(() => {});
				}
			}
			if(!this.myMove){hurried = false;}
			if(ticking !== null){clearTimeout(ticking);}
			// at zero nothing changes until the server says
			ticking = setTimeout(() => this.runClock(), left > 0 ? ((left - 1) % 100) + 1 : 100);
		},
		stopClock(){
			if(ticking !== null){clearTimeout(ticking);}
			ticking = null;
		}
	}
});
