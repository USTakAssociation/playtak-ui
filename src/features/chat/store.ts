import {defineStore}from 'pinia';
import {ref}from 'vue';
import {commands}from '../../shared/protocol/protocol.ts';
import {messageHtml}from './markdown.ts';

export type RoomKind = 'global' | 'room' | 'priv' | 'admin';

export type Entry =
	| {kind: 'time'; text: string}
	| {kind: 'move'; text: string}
	| {kind: 'separator'}
	| {kind: 'message'; name: string; html: string};

export interface Room{
	// "global-", "room-<name>", "priv-<player>" or "admin-admin", as the server names them
	id: string;
	kind: RoomKind;
	name: string;
	entries: Entry[];
	unread: boolean;
	// the last time written, so it's written only when it changes
	lastTime: string;
	// the last game a separator was written for
	lastGameId: number | string | null;
}

// what chat needs from the connection
export interface ChatConnection{
	send(line: string): void;
	challenge(player: string): void;
	myName(): string;
}

let connection: ChatConnection = {send(){}, challenge(){}, myName: () => ''};

export const useChatStore = defineStore('chat', () => {
	// in the order they were opened, which is the order of their message areas
	const rooms = ref<Room[]>([]);
	// the room list's order: the open room first, then a room with news
	const order = ref<string[]>([]);
	const current = ref('global-');
	// counts every change, so the view knows to scroll to the newest line
	const revision = ref(0);

	const room = (id: string) => rooms.value.find((r) => r.id === id);

	function connect(c: ChatConnection){
		connection = c;
	}
	function createRoom(id: string){
		if(room(id)){return;}
		const [kind] = id.split('-', 1) as [RoomKind];
		rooms.value.push({id, kind, name: id.slice(kind.length + 1), entries: [], unread: false, lastTime: '', lastGameId: null});
		order.value.push(id);
	}
	function selectRoom(id: string){
		const r = room(id);
		if(!r){return;}
		r.unread = false;
		current.value = id;
		toFront(id);
		revision.value++;
	}
	function closeRoom(id: string){
		const r = room(id);
		if(!r || id === 'global-'){return;}
		rooms.value.splice(rooms.value.indexOf(r), 1);
		order.value.splice(order.value.indexOf(id), 1);
		if(current.value === id){selectRoom('global-');}
		if(r.kind === 'room'){connection.send(commands.leaveRoom(r.name));}
	}
	// A chat line from the server; a new private sender opens a room. moveLabel (the game's latest move) goes
	// first in the game's room. Returns whether the message showed, and so whether moveLabel was written.
	function received(kind: RoomKind, roomName: string, name: string, text: string, moveLabel = ''): boolean{
		const id = `${kind}-${roomName}`;
		if(id !== current.value){
			if(kind === 'priv'){createRoom(id);}
			const r = room(id);
			if(r){
				r.unread = true;
				toFront(id);
				toFront(current.value);
			}
		}
		const r = room(id);
		if(!r){return false;}
		if(moveLabel){r.entries.push({kind: 'move', text: moveLabel});}
		writeTime(r);
		r.entries.push({kind: 'message', name, html: messageHtml(text, connection.myName())});
		revision.value++;
		return true;
	}
	function insertTimeMarker(id: string){
		const r = room(id);
		if(r && writeTime(r)){revision.value++;}
	}
	function insertMoveMarker(id: string, label: string){
		const r = room(id);
		if(!r){return;}
		r.entries.push({kind: 'move', text: label});
		revision.value++;
	}
	// a separator between games, once per game, never at the top
	function insertGameSeparator(id: string, gameId: number | string | null){
		const r = room(id);
		if(!r || (gameId && r.lastGameId === gameId)){return;}
		if(r.entries.length){
			r.entries.push({kind: 'separator'});
			revision.value++;
		}
		if(gameId){r.lastGameId = gameId;}
	}
	function send(text: string){
		const r = room(current.value);
		if(!r){return;}
		connection.send(
			r.kind === 'global' ? commands.shout(text)
				: r.kind === 'room' ? commands.shoutRoom(r.name, text)
					: r.kind === 'admin' ? text
						: commands.tell(r.name, text)
		);
	}
	function challenge(player: string){
		connection.challenge(player);
	}
	function isMe(player: string){
		return player === connection.myName();
	}

	function toFront(id: string){
		const at = order.value.indexOf(id);
		if(at < 0){return;}
		order.value.splice(at, 1);
		order.value.unshift(id);
	}
	function writeTime(r: Room): boolean{
		const now = new Date();
		const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
		if(time === r.lastTime){return false;}
		r.lastTime = time;
		r.entries.push({kind: 'time', text: time});
		return true;
	}

	return {
		rooms, order, current, revision, room,
		connect, createRoom, selectRoom, closeRoom, received, insertTimeMarker, insertMoveMarker, insertGameSeparator, send, challenge, isMe
	};
});
