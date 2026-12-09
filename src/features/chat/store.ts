import {defineStore}from 'pinia';
import {commands}from '../../shared/protocol/protocol.ts';
import {messageHtml}from './markdown.ts';

export type RoomKind = 'global' | 'room' | 'priv' | 'admin';

export type Entry =
	| {kind: 'time'; text: string}
	| {kind: 'move'; text: string}
	| {kind: 'separator'}
	| {kind: 'message'; name: string; html: string};

export interface Room{
	// "global-", "room-<name>", "priv-<player>" or "admin-admin", as the server's messages name them
	id: string;
	kind: RoomKind;
	name: string;
	entries: Entry[];
	unread: boolean;
	// the time last written in the room, so a time is written only when it changes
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

export const useChatStore = defineStore('chat', {
	state: () => ({
		// in the order they were opened, which is the order of their message areas
		rooms: [] as Room[],
		// the room list's order: the open room first, then a room with news
		order: [] as string[],
		current: 'global-',
		hideTimes: localStorage.getItem('hide-chat-time') === 'true',
		// counts every change, so the view knows to scroll to the newest line
		revision: 0
	}),
	getters: {
		room: (state) => (id: string) => state.rooms.find((r) => r.id === id)
	},
	actions: {
		connect(c: ChatConnection){
			connection = c;
		},
		createRoom(id: string){
			if(this.room(id)){return;}
			const [kind] = id.split('-', 1) as [RoomKind];
			this.rooms.push({id, kind, name: id.slice(kind.length + 1), entries: [], unread: false, lastTime: '', lastGameId: null});
			this.order.push(id);
		},
		selectRoom(id: string){
			const room = this.room(id);
			if(!room){return;}
			room.unread = false;
			this.current = id;
			this.toFront(id);
			this.revision++;
		},
		closeRoom(id: string){
			const room = this.room(id);
			if(!room || id === 'global-'){return;}
			this.rooms.splice(this.rooms.indexOf(room), 1);
			this.order.splice(this.order.indexOf(id), 1);
			if(this.current === id){this.selectRoom('global-');}
			if(room.kind === 'room'){connection.send(commands.leaveRoom(room.name));}
		},
		// A chat line from the server. A private message from someone new opens their room. moveLabel is
		// the game's last move, written first when this is the game's room and the move is new.
		// Returns whether the message was shown, and so whether moveLabel was written.
		received(kind: RoomKind, roomName: string, name: string, text: string, moveLabel = ''): boolean{
			const id = `${kind}-${roomName}`;
			if(id !== this.current){
				if(kind === 'priv'){this.createRoom(id);}
				const room = this.room(id);
				if(room){
					room.unread = true;
					this.toFront(id);
					this.toFront(this.current);
				}
			}
			const room = this.room(id);
			if(!room){return false;}
			if(moveLabel){room.entries.push({kind: 'move', text: moveLabel});}
			this.writeTime(room);
			room.entries.push({kind: 'message', name, html: messageHtml(text, connection.myName())});
			this.revision++;
			return true;
		},
		insertTimeMarker(id: string){
			const room = this.room(id);
			if(room && this.writeTime(room)){this.revision++;}
		},
		insertMoveMarker(id: string, label: string){
			const room = this.room(id);
			if(!room){return;}
			room.entries.push({kind: 'move', text: label});
			this.revision++;
		},
		// a line between one game and the next in a room, once per game and never at the top
		insertGameSeparator(id: string, gameId: number | string | null){
			const room = this.room(id);
			if(!room || (gameId && room.lastGameId === gameId)){return;}
			if(room.entries.length){
				room.entries.push({kind: 'separator'});
				this.revision++;
			}
			if(gameId){room.lastGameId = gameId;}
		},
		send(text: string){
			const room = this.room(this.current);
			if(!room){return;}
			connection.send(
				room.kind === 'global' ? commands.shout(text)
					: room.kind === 'room' ? commands.shoutRoom(room.name, text)
						: room.kind === 'admin' ? text
							: commands.tell(room.name, text)
			);
		},
		challenge(player: string){
			connection.challenge(player);
		},
		isMe(player: string){
			return player === connection.myName();
		},
		toFront(id: string){
			const at = this.order.indexOf(id);
			if(at < 0){return;}
			this.order.splice(at, 1);
			this.order.unshift(id);
		},
		writeTime(room: Room): boolean{
			const now = new Date();
			const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
			if(time === room.lastTime){return false;}
			room.lastTime = time;
			room.entries.push({kind: 'time', text: time});
			return true;
		}
	}
});
