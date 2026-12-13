// A games row as the history shows it, and as PTN: from the old games site (playtak-games), whose PTN the
// API's own /ptn/{id} matches.
import {toPTN}from '../../shared/ptn/ptn.ts';
import type {GameRow}from './api.ts';

// before this, games were anonymised: no names, and no clock recorded
const NAMED_FROM = 1461430800000;
const STANDARD_PIECES = [0, 0, 0, 10, 15, 21, 30, 40, 50];
const STANDARD_CAPS = [0, 0, 0, 0, 0, 1, 1, 2, 2];

const pieces = (g: GameRow) => g.pieces === -1 ? STANDARD_PIECES[g.size] : g.pieces;
const caps = (g: GameRow) => g.capstones === -1 ? STANDARD_CAPS[g.size] : g.capstones;

// "2024-01-31 17:05:09", in UTC
export const dateText = (ms: number) => new Date(ms).toISOString().replace('T', ' ').split('.')[0];

// half flats as "2.5"
export const komiText = (komi: number) => `${Math.floor(komi / 2)}.${(komi % 2) * 5}`;

// what differs from the usual rules: komi, the piece counts, the opening
export function rulesLines(g: GameRow): string[]{
	const lines = [];
	if(g.komi > 0){lines.push(`Komi: ${komiText(g.komi)}`);}
	if(pieces(g) !== STANDARD_PIECES[g.size] || caps(g) !== STANDARD_CAPS[g.size]){lines.push(`Pieces: ${g.pieces}/${g.capstones}`);}
	if(g.opening && g.opening !== 'swap'){lines.push(g.opening.replace(/\b\w/g, (c) => c.toUpperCase()));}
	return lines;
}

// "10 + 20" (minutes + seconds a move), "10 + 2n" when it scales with the move number, "10 min" without;
// none before clocks were recorded
export function clockText(g: GameRow): string{
	if(g.date < NAMED_FROM){return '';}
	const minutes = g.timertime / 60;
	if(g.timerinc > 0){return `${minutes} + ${g.increment_scales ? (g.timerinc === 1 ? 'n' : `${g.timerinc}n`) : g.timerinc}`;}
	return `${minutes} min`;
}

// extra time, "+5 min @35": both halves, or it isn't any
export const extraText = (g: GameRow) => g.date >= NAMED_FROM && g.extra_time_trigger > 0 && g.extra_time_amount > 0
	? `+${g.extra_time_amount / 60} min @${g.extra_time_trigger}` : '';

export const typeText = (g: GameRow) => g.tournament === 1 ? 'Tournament' : g.unrated === 1 ? 'Unrated' : 'Normal';

// a change in tenths of a point as "+1.5"
const changeText = (change: number) => `${change < 0 ? '-' : '+'}${Math.floor(Math.abs(change) / 10)}.${Math.abs(change) % 10}`;

// A player's rating at the game, with what the game changed it by: none for a game that couldn't count
// (small, unrated, a side unrated, too short, unfinished, or set aside), "+?" while the rating job hasn't
// reached it. Ratings under 100 aren't real ones and show nothing.
export function ratingText(g: GameRow, color: 'white' | 'black'): string{
	const rating = g[`rating_${color}`];
	if(rating < 100){return '';}
	const uncounted = g.size < 5 || g.unrated === 1 || !g.rating_white || !g.rating_black || g.result === '0-0'
		|| g.notation.length < 6 || (g.rating_change_white === -2000 && g.rating_change_black === -2000);
	if(uncounted){return String(rating);}
	if(g.rating_change_white < 0 && g.rating_change_black < 0){return `${rating} +?`;}
	return `${rating} ${changeText(g[`rating_change_${color}`])}`;
}

const tag = (key: string, value: unknown) => `[${key} "${value}"]\n`;

// "10:0", "1:30", "45": hours and minutes only when there are some
function duration(seconds: number){
	const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
	return (h ? `${h}:` : '') + (h || m ? `${m}:` : '') + s;
}

// the moves, a numbered line per pair; double black stack's first ply places two
function moves(g: GameRow){
	const plies = g.notation ? toPTN(g.notation).split(' ') : [];
	if(plies.length && g.opening === 'double black stack'){plies[0] = '2' + plies[0];}
	let text = '';
	plies.forEach((ply, i) => {
		text += (i % 2 ? ' ' : `\n${i / 2 + 1}. `) + ply;
	});
	return text;
}

// The game as PTN: its tags, the moves, the result.
export function gamePTN(g: GameRow): string{
	const named = g.date >= NAMED_FROM;
	const [day, time] = dateText(g.date).split(' ');
	const clock = duration(g.timertime) + (g.timerinc ? ` +${g.timerinc}${g.increment_scales ? 'n' : ''}` : '')
		+ (g.extra_time_trigger > 0 && g.extra_time_amount > 0 ? ` @${g.extra_time_trigger} +${duration(g.extra_time_amount)}` : '');
	return tag('Site', 'PlayTak.com') + tag('Event', 'Online Play') + tag('Date', day.replaceAll('-', '.')) + tag('Time', time)
		+ tag('Player1', named ? g.player_white : 'Anon') + (g.rating_white ? tag('Rating1', g.rating_white) : '')
		+ tag('Player2', named ? g.player_black : 'Anon') + (g.rating_black ? tag('Rating2', g.rating_black) : '')
		+ tag('Clock', clock) + tag('Result', g.result) + tag('Size', g.size) + tag('Komi', g.komi / 2)
		+ tag('Flats', pieces(g)) + tag('Caps', caps(g))
		// left out for the usual swap, so older PTN is unchanged
		+ (g.opening && g.opening !== 'swap' ? tag('Opening', g.opening) : '')
		+ '\n' + moves(g) + '\n' + g.result + '\n';
}

// saved as "white vs black 2024.01.31 17.05.ptn", the game's own start
export function ptnFileName(g: GameRow): string{
	const [day, time] = dateText(g.date).split(' ');
	return `${g.player_white} vs ${g.player_black} ${day.replaceAll('-', '.')} ${time.slice(0, 5).replace(':', '.')}.ptn`;
}
