// How the seek and game lists write a game's rules.
import type {GameRules}from '../../shared/protocol/protocol.ts';
import {STANDARD_PIECES}from '../game/tak-game.ts';

// "10 + 20", or "10 min" with no increment; scaling increments as "10 + n", "5 + 2n"
export function timeControl(g: Pick<GameRules, 'time' | 'increment' | 'incrementScales'>): string{
	const minutes = Math.floor(g.time / 60);
	if(g.increment <= 0){return `${minutes} min`;}
	const increment = g.incrementScales ? (g.increment === 1 ? 'n' : `${g.increment}n`) : g.increment;
	return `${minutes} + ${increment}`;
}

// extra time at a move, "+5 min @35" or "+10s @35"; null when none
export function extraTime(g: Pick<GameRules, 'triggerMove' | 'timeAmount'>): string | null{
	if(!(g.triggerMove > 0 && g.timeAmount > 0)){return null;}
	const seconds = Math.round(g.timeAmount);
	return `+${seconds % 60 ? `${seconds}s` : `${seconds / 60} min`} @${g.triggerMove}`;
}

export function timeTip(g: Pick<GameRules, 'incrementScales'>): string{
	return g.incrementScales ? 'Time (minutes) and increment (seconds). n is the current move number' : 'Time (minutes) and increment (seconds)';
}

// Non-standard rules: a Rules-column line, a tooltip, and the narrow screen's details-menu entries.
export function rules(g: GameRules){
	const komi = `${Math.floor(g.komi / 2)}${g.komi & 1 ? '.5' : ''}`;
	const [pieces, caps] = STANDARD_PIECES[g.size] ?? [];
	const piecesVary = g.pieces !== pieces || g.capstones !== caps;
	const doubleBlackStack = g.opening !== 'swap';
	const opening = g.opening === 'double black stack' ? 'Double Black Stack' : 'Single Swap';
	const lines: string[] = [];
	const tips: string[] = [];
	const menu: [string, string][] = [];
	if(g.komi > 0){
		lines.push(`Komi: ${komi}`);
		tips.push('Komi: if the game ends without a road, Black adds this to their flat count.');
		menu.push(['Komi:', komi]);
	}
	if(piecesVary){
		lines.push(`Pieces: ${g.pieces}/${g.capstones}`);
		tips.push('Pieces: the number of stones/capstones each player has.');
		menu.push(['Pieces:', `${g.pieces}/${g.capstones}`], ['Capstones:', String(g.capstones)]);
	}
	if(doubleBlackStack){
		lines.push(opening);
		tips.push('Double Black Stack: White opens by placing a stack of two black flats.');
		menu.push(['Opening:', opening]);
	}
	return {lines, tips, menu};
}

export function gameType(g: Pick<GameRules, 'unrated' | 'tournament'>): {name: string; tip: string}{
	if(g.tournament && !g.unrated){return {name: 'Tournament', tip: 'Tournament game'};}
	if(g.unrated && !g.tournament){return {name: 'Unrated', tip: 'Unrated game'};}
	if(!g.unrated && !g.tournament){return {name: 'Normal', tip: 'Normal game'};}
	return {name: '', tip: ''};
}

// your rating against theirs, in steps of 150: an arrow and a sentence
export function ratingAgainst(rating: number, mine: number): {mark: 'up' | 'down' | 'equal'; text: string}{
	const gap = 150;
	const steps = Math.min(Math.floor(Math.abs(rating - mine) / gap), 3);
	const how = ['', 'a bit', 'moderately', 'much'][steps];
	if(rating >= mine + gap){return {mark: 'up', text: `This player is ${how} stronger than you`};}
	if(rating <= mine - gap){return {mark: 'down', text: `This player is ${how} weaker than you`};}
	return {mark: 'equal', text: 'This player is approximately your level'};
}

// everything a row shows of a game's rules
export function describe(g: GameRules){
	return {time: timeControl(g), extra: extraTime(g), timeTip: timeTip(g), rules: rules(g), type: gameType(g)};
}
