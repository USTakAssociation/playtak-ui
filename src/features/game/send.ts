// Commands to the server, and the watch for its replies: a line sent expects one back.
import {connection}from '../../shared/connection/connection.ts';
import {notify}from '../../shared/notify.ts';

// The keepalive PING keeps a reply due while the connection is quiet. "Server unresponsive" every
// 4 seconds a command goes unanswered; after three PINGs' worth of silence the connection is dropped and
// a fresh one logs back in. Longer than a deploy or a load spike usually stalls the server.
export const PING_MS = 10000;
const UNRESPONSIVE_MS = 4000;
const DEAD_MS = 3 * PING_MS;
let waiting: ReturnType<typeof setInterval> | null = null;

function waitForReply(){
	if(waiting !== null){return;}
	const since = Date.now();
	waiting = setInterval(() => {
		if(Date.now() - since < DEAD_MS){notify('danger', 'Server unresponsive');}
		else{
			gotReply();
			connection.drop();
		}
	}, UNRESPONSIVE_MS);
}

export function gotReply(){
	if(waiting !== null){
		clearInterval(waiting);
		waiting = null;
	}
}

export function send(line: string){
	if(connection.send(line)){waitForReply();}
	else{notify('danger', 'You are not logged on to the server');}
}
