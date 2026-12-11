// window.playtakGame: the game store as the old scripts use it. Their gameData is `data`, so what
// they write the panel shows. Deleted once the game itself moves to Vue.
import type {Pinia}from 'pinia';
import {useGameStore}from '../features/game/store.ts';
import type {Color}from '../features/game/tak-game.ts';
import type {Request}from '../features/game/store.ts';
import {ptnMoves}from '../features/game/format.ts';

declare global{
	interface Window{playtakGame: ReturnType<typeof makeBridge>}
}

export function installGameBridge(pinia: Pinia){
	window.playtakGame = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const game = useGameStore(pinia);
	return {
		get data(){return game.data;},
		get names(){return game.names;},
		get undo(){return game.undo;},
		set undo(state: Request){game.undo = state;},
		get draw(){return game.draw;},
		set gameOverButton(shown: boolean){game.gameOverButton = shown;},
		set draw(state: Request){game.draw = state;},
		resetData: () => game.resetData(),
		setNames: (white?: string, black?: string) => game.setNames(white, black),
		setBottom(color: Color){game.bottom = color;},
		get myMove(){return game.myMove;},
		get serverClock(){return game.serverClock;},
		setClocks: (white: number, black: number, noHurry?: boolean) => game.setClocks(white, black, noHurry),
		clockFromServer: (white: number, black: number) => game.clockFromServer(white, black),
		clocksNow: () => game.clocksNow(),
		runClock: () => game.runClock(),
		stopClock: () => game.stopClock(),
		notate: (ply: number, text: string) => game.notate(ply, text),
		notateResult(result: string){game.ended = result;},
		unnotate: () => game.unnotate(),
		clearNotation: () => game.clearNotation(),
		ptnMoves: () => ptnMoves(game.plies, game.ended)
	};
}
