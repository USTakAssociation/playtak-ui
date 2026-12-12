// The 2D board: PTN Ninja in the #ninja iframe, driven by messages. These are the messages the page sends
// it; what it sends back is handled in src/legacy/board-bridge.ts until the game moves to Vue.
import {useSettingsStore}from '../settings/store.ts';

const frame = () => document.getElementById('ninja') as HTMLIFrameElement;

export function send2DAction(action: string, value?: unknown): void{
	frame().contentWindow!.postMessage({action, value}, '*');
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

// {time1, time2, timerTurn}; the time it was sent lets PTN Ninja allow for the message's delay
export function set2DGameTime(payload: object): void{
	send2DAction('SET_GAME_TIME', {lastTimeUpdateWall: Date.now(), ...payload});
}

// keeps the board clear of the side panels: the settings drawer or the notation on the left, the chat on the right
export function set2DBoardPadding(): void{
	const notationWidth = document.getElementById('rmenu')!.clientWidth;
	const settingsWidth = document.getElementById('settings-drawer')!.clientWidth;
	const chatHidden = document.getElementById('cmenu')!.hasAttribute('hidden');
	const style = frame().style;
	style.paddingLeft = (settingsWidth > 0 ? settingsWidth : notationWidth) + 'px';
	style.paddingRight = (chatHidden ? 0 : useSettingsStore().values.chatWidth + 10) + 'px';
}
