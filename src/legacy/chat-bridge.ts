// window.chathandler: what the old scripts still call to drive chat, now the chat store.
// The server (src/features/game/server.ts) feeds it messages and game rooms and shows the panel, the board bridge's start-up starts it.
// Deleted once those move to Vue.
import type {Pinia}from 'pinia';
import {useChatStore, type RoomKind}from '../features/chat/store.ts';
import {challenge}from '../features/create-game/form.ts';
import {server}from '../features/game/server.ts';
import {usePanelsStore}from '../features/layout/panels.ts';

// the old scripts' globals this reaches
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
		challenge,
		myName: () => server.myname ?? ''
	});
	return {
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
		// the chat panel, shown for a private message
		showPanel(){usePanelsStore(pinia).chat = true;}
	};
}
