// window.chathandler: what the old scripts still call to drive chat, now the chat store.
// server.js feeds it messages and game rooms, main.js starts it, settings.js sizes the panel
// and hides the times. Deleted once those move to Vue.
import type {Pinia}from 'pinia';
import {useChatStore, type RoomKind}from '../features/chat/store.ts';

// the old scripts' globals this reaches
declare const server: {send(line: string): void; challengePlayer(player: string): void; myname: string};
declare const gameData: {chatRoom?: string; lastMoveLabel?: string; lastShownMoveLabel?: string};

declare global{
	interface Window{chathandler: ReturnType<typeof makeBridge>}
}

export function installChatBridge(pinia: Pinia){
	window.chathandler = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const chat = useChatStore(pinia);
	chat.connect({
		send: (line) => server.send(line),
		challenge: (player) => server.challengePlayer(player),
		myName: () => server.myname ?? ''
	});
	return {
		chat_width: 200,
		init(){
			chat.createRoom('global-');
			chat.selectRoom('global-');
		},
		// a room's title comes from its id
		createRoom: (id: string) => chat.createRoom(id),
		selectRoom: (id: string) => chat.selectRoom(id),
		received(kind: RoomKind, roomName: string, name: string, text: string){
			// the game's latest move goes in before the first message after it
			const id = `${kind}-${roomName}`;
			const move = gameData.chatRoom === id && gameData.lastMoveLabel !== gameData.lastShownMoveLabel ? gameData.lastMoveLabel ?? '' : '';
			if(chat.received(kind, roomName, name, text, move) && move){gameData.lastShownMoveLabel = move;}
		},
		insertTimeMarker: (id: string) => chat.insertTimeMarker(id),
		insertMoveMarker: (id: string, label: string) => chat.insertMoveMarker(id, label),
		insertGameSeparator: (id: string, gameId: number | string | null) => chat.insertGameSeparator(id, gameId),
		hideChatTime(){
			const hide = (document.getElementById('hide-chat-time') as HTMLInputElement).checked;
			localStorage.setItem('hide-chat-time', String(hide));
			chat.hideTimes = hide;
		},
		adjustChatWidth(width: number){
			this.chat_width = width;
			document.getElementById('chat-size-display')!.textContent = String(width);
			(document.getElementById('chat-size-slider') as HTMLInputElement).value = String(width);
			// the width inside the padding and border, as jQuery's .width() set it
			const panel = document.getElementById('cmenu')!;
			const style = getComputedStyle(panel);
			const edges = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
			panel.style.width = `${width + edges.reduce((sum, edge) => sum + parseFloat(style[edge]), 0)}px`;
			const vertical = window.screen.width < window.screen.height;
			if(localStorage['showchat' + (vertical ? 'v' : 'h')] === 'hide'){return;}
			document.getElementById('chat-toggle-button')!.style.right = `${width + 12}px`;
		}
	};
}
