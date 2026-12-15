// The 2D board: PTN Ninja in the #ninja iframe. Messages to it; replies are handled in boards.ts.
import {usePanelsStore}from '../layout/panels.ts';
import {useSettingsStore}from '../settings/store.ts';

const frame = () => document.getElementById('ninja') as HTMLIFrameElement;

// to PTN Ninja's origin only, so the game never reaches whatever else the frame might be showing
export function send2DAction(action: string, value?: unknown): void{
	const {src, contentWindow} = frame();
	if(!src || !contentWindow){return;}
	contentWindow.postMessage({action, value}, new URL(src).origin);
}

// PTN Ninja's messages, and nothing from any other window
export function onNinjaMessage(handler: (action: string, value: any) => void): () => void{
	const listener = (event: MessageEvent) => {
		if(event.source === frame().contentWindow){handler(event.data.action, event.data.value);}
	};
	addEventListener('message', listener);
	return () => removeEventListener('message', listener);
}

// 1 white, 2 black: the side the board lets you move; null, both
export const set2DPlayer = (player: 1 | 2 | null) => send2DAction('SET_PLAYER', player);
export const goToPly = (plyID: number) => send2DAction('GO_TO_PLY', {plyID, isDone: true});
export const set2DUI = (value: object) => send2DAction('SET_UI', value);
export const set2DBoard = (ptn: string) => send2DAction('SET_CURRENT_PTN', ptn);
export const appendPly = (ply: string) => send2DAction('APPEND_PLY', ply);
export const setDisable2DBoard = (disabled: boolean) => send2DAction('SET_UI', {disableBoard: disabled});
export const set2DGameTimerTurn = (turn: number) => send2DAction('SET_GAME_TIMER_TURN', turn);
export const set2DTimerLive = (live: unknown) => send2DAction('SET_TIMER_LIVE', Boolean(live));

// {time1, time2, timerTurn}; the send time lets PTN Ninja allow for delay
export function set2DGameTime(payload: object): void{
	send2DAction('SET_GAME_TIME', {lastTimeUpdateWall: Date.now(), ...payload});
}

// clears the side panels: drawer or notation left, chat right
export function set2DBoardPadding(): void{
	const notationWidth = document.getElementById('game-drawer')!.clientWidth;
	const settingsWidth = document.getElementById('settings-drawer')!.clientWidth;
	const style = frame().style;
	style.paddingLeft = (settingsWidth > 0 ? settingsWidth : notationWidth) + 'px';
	style.paddingRight = (usePanelsStore().chat ? useSettingsStore().values.chatWidth + 10 : 0) + 'px';
}
