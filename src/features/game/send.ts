// Commands to the server, and the watch for its replies: a line sent expects one back.
import {connection}from '../../shared/connection/connection.ts';
import {link}from '../../shared/connection/status.ts';
import {notify}from '../../shared/notify.ts';

// The keepalive PING keeps a reply due while the connection is quiet. The banner says the server is quiet
// once a command goes 4 seconds unanswered; at the first check past 10 seconds (12) the connection is dropped
// and a fresh one logs back in, which gets your game back from the server's replay. A server stall that
// long reconnects too; that costs a log-in, where waiting on a dead connection costs clock time.
export const PING_MS = 10000;
const UNRESPONSIVE_MS = 4000;
const DEAD_MS = 10000;
let waiting: ReturnType<typeof setInterval> | null = null;

function waitForReply(){
	if(waiting !== null){return;}
	const since = Date.now();
	waiting = setInterval(() => {
		if(Date.now() - since < DEAD_MS){link.state = 'quiet';}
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
	if(link.state === 'quiet'){link.state = 'ok';}
}

export function send(line: string){
	if(connection.send(line)){waitForReply();}
	else{notify('danger', 'You are not logged on to the server');}
}
