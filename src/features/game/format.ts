// How the game panel writes clocks and rules.
import type {GameData}from './store.ts';

// A clock: "m:ss" from a minute up, else seconds and tenths ("09" and "1"), the tenths drawn small
export function clockText(ms: number): {main: string; tenths?: string}{
	const pad = (n: number) => String(n).padStart(2, '0');
	if(ms > 59900){
		const s = Math.ceil(ms / 1000);
		return {main: Math.floor(s / 60) + ':' + pad(s % 60)};
	}
	const ds = Math.ceil(Math.max(ms, 0) / 100);
	return {main: pad(Math.floor(ds / 10)) + '.', tenths: String(ds % 10)};
}

// komi is in half flats: "+2", "+1½", "+½"
export function komiText(komi: number){
	return '+' + (Math.floor(komi / 2) || (komi & 1 ? '' : '0')) + (komi & 1 ? '½' : '');
}

// "+n" / "+2n" when it scales with the move number, else as the clock writes it, "+:15" or "+1:00"
export function incrementText(increment: number, scales: boolean){
	if(scales){return '+' + (increment === 1 ? 'n' : increment + 'n');}
	const seconds = increment % 60;
	return '+' + (Math.floor(increment / 60) || '') + ':' + (seconds < 10 ? '0' : '') + seconds;
}

export function incrementTip(increment: number, scales: boolean){
	return scales
		? `Time increment - n is the current move number, so the increment grows each move: move 1 = +${increment}s, move 2 = +${increment * 2}s, move 3 = +${increment * 3}s…`
		: 'Time increment - Extra time added each move';
}

// the move it comes at, then whole minutes or seconds: "20/+5", "40/+610s"
export function extraTimeText({triggerMove, timeAmount}: Pick<GameData, 'triggerMove' | 'timeAmount'>){
	return `${triggerMove}/+${timeAmount % 60 ? Math.round(timeAmount) + 's' : timeAmount / 60}`;
}
