// The game as PTN, out of the page: downloaded, copied, as a link, or opened in PTN Ninja.
import {useGameStore}from './store.ts';
import {ptnMoves}from './format.ts';
import {notify}from '../../shared/notify.ts';

const tag = (key: string, value: unknown) => '[' + key + ' "' + value + '"]\r\n';
const zero = (t: number) => (t < 10 ? '0' : '') + t;

// the game so far, with its tags; given a link's id, the link downloads it under the players' names and the time
export function getNotation(id?: string): string{
	const game = useGameStore(), g = game.data;
	const {white, black} = game.names;
	const date = new Date();
	const day = date.getFullYear() + '.' + (date.getMonth() + 1) + '.' + date.getDate();
	if(id){
		document.getElementById(id)?.setAttribute('download', `${white} vs ${black} ${day} ${date.getHours()}.${zero(date.getMinutes())}.ptn`);
	}
	return tag('Site', 'PlayTak.com') + tag('Date', day) + tag('Player1', white) + tag('Player2', black) + tag('Size', g.size)
		+ tag('Komi', g.komi / 2) + tag('Flats', g.pieces) + tag('Caps', g.capstones)
		// PTN Ninja's tag, left out for the usual swap
		+ (g.opening && g.opening !== 'swap' ? tag('Opening', g.opening) : '')
		+ tag('Result', g.result) + '\r\n' + ptnMoves(game.plies, game.ended);
}

export function downloadNotation(id: string): void{
	document.getElementById(id)?.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(getNotation(id)));
}

function copy(text: string, done: string, failed = 'Unable to copy!'){
	navigator.clipboard.writeText(text).then(() => notify('success', done), () => notify('danger', failed));
}

export function copyGameIdToClipboard(): void{
	const id = String(useGameStore().data.id || '');
	copy(id, 'Copied Game ID: ' + id, 'Unable to copy Game ID!');
}

export function copyNotationToClipboard(): void{
	copy(getNotation(), 'Copied PTN!');
}

export function copyNotationLink(): void{
	copy('https://www.playtak.com/?load=' + encodeURIComponent(getNotation()), 'Copied PTN Link!');
}

export function openInPtnNinja(): void{
	window.open('https://ptn.ninja/' + encodeURIComponent(getNotation()), '_blank');
}
