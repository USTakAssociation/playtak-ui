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

export const useGameStore = defineStore('game', {
	state: () => ({
		data: defaultGameData(),
		names: {white: 'You', black: 'You'} as Record<Color, string>,
		// whose box is at the bottom of the panel: yours in your own game, black otherwise
		bottom: 'black' as Color,
		// milliseconds left, as last drawn, and whether a low clock shows in red
		clocks: {white: 0, black: 0} as Record<Color, number>,
		hurry: {white: false, black: false} as Record<Color, boolean>,
		// the move list: each ply as it was written, then the result once the game has ended
		plies: [] as Ply[],
		ended: '',
		undo: '' as Request,
		draw: '' as Request
	}),
	getters: {
		toMove: (state): Color => state.data.move_count % 2 === 0 ? 'white' : 'black',
		top: (state): Color => state.bottom === 'white' ? 'black' : 'white'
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
		}
	}
});
