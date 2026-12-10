// The New Game form: what it holds, the tournament presets that fill and lock it, and the
// settings kept for next time under the key the old form used.
import {reactive}from 'vue';
import {STANDARD_PIECES}from '../game/tak-game.ts';
import {hideDialog, showDialog}from '../../shared/ui/dialogs.ts';
import type {Opening}from '../game/tak-game.ts';
import type {SeekRequest}from '../../shared/protocol/protocol.ts';

export const STORAGE_KEY = 'current-game-settings';

// as the selects hold them: strings, or numbers after a preset or a number field
type Value = string | number;

export interface GameSettings{
	size: Value;
	pieces: Value;
	capstones: Value;
	komi: Value;
	// 0 normal, 1 tournament, 2 unrated
	type: Value;
	// seconds
	time: Value;
	// "20" fixed, or "1*n", "2*n": n times the move number
	increment: string;
	// '' for no extra time
	trigger_move: Value;
	// seconds
	time_amount: Value;
	opening: string;
	color?: string;
}

const DEFAULTS = {
	size: '5', pieces: '21', capstones: '1', komi: '0', type: '0', time: '600', increment: '20',
	trigger_move: '', time_amount: '', opening: 'swap', color: 'A', opponent: '', preset: 'none'
};

export const form = reactive<Required<GameSettings> & {opponent: string; preset: string}>({...DEFAULTS});

interface Preset extends Omit<GameSettings, 'increment'>{
	increment: number;
	increment_scales: boolean;
}

// tournament settings; each asks for an opponent
const tournament = {komi: 4, type: 1, increment_scales: false, trigger_move: '', time_amount: '', opening: 'swap'};
export const PRESETS: Record<string, Preset> = {
	beginner: {...tournament, size: 6, pieces: 30, capstones: 1, time: 900, increment: 10},
	intermediate: {...tournament, size: 6, pieces: 30, capstones: 1, time: 900, increment: 10},
	league: {...tournament, size: 6, pieces: 30, capstones: 1, time: 600, increment: 20},
	'7_open': {...tournament, size: 7, pieces: 40, capstones: 2, time: 1200, increment: 15, trigger_move: 40, time_amount: 600},
	'7_blitz': {...tournament, size: 7, pieces: 40, capstones: 2, time: 300, increment: 5},
	'trans-atlan': {...tournament, size: 6, pieces: 30, capstones: 1, time: 1200, increment: 15, trigger_move: '35', time_amount: '600'},
	'tak-open': {...tournament, size: 6, pieces: 30, capstones: 1, time: 900, increment: 15},
	mentee: {...tournament, size: 6, pieces: 30, capstones: 1, time: 600, increment: 15},
	'tiebreaker-blitz': {...tournament, size: 6, pieces: 30, capstones: 1, time: 180, increment: 5}
};

// the increment select's value as the server's two fields
export function parseIncrement(value: Value): {increment: number; incrementScales: boolean}{
	const text = String(value ?? '0');
	const scales = text.endsWith('*n');
	return {increment: parseInt(scales ? text.slice(0, -2) : text, 10) || 0, incrementScales: scales};
}

// what a preset leaves alone: the color and the opponent
const settingKeys = ['size', 'pieces', 'capstones', 'komi', 'type', 'time', 'increment', 'trigger_move', 'time_amount', 'opening'] as const;

function current(): GameSettings{
	return Object.fromEntries(settingKeys.map((k) => [k, form[k]])) as unknown as GameSettings;
}

function stored(): Partial<GameSettings>{
	try{
		return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
	}
	catch{
		return {};
	}
}

function fill(values: Partial<GameSettings>){
	for(const k of settingKeys){
		if(values[k] !== undefined){(form as Record<string, Value>)[k] = values[k];}
	}
	form.opening = values.opening || 'swap';
}

// Choosing a preset keeps what was there, to bring back when None is chosen again
export function choosePreset(name: string){
	form.preset = name;
	const preset = PRESETS[name];
	if(!preset){
		const values = stored();
		if(Object.keys(values).length){fill(values);}
		return;
	}
	localStorage.setItem(STORAGE_KEY, JSON.stringify(current()));
	const {increment, increment_scales, ...rest} = preset;
	fill({...rest, increment: increment_scales ? `${increment}*n` : String(increment)});
}

export function chooseSize(size: Value){
	form.size = size;
	const standard = STANDARD_PIECES[Number(size)];
	if(standard){[form.pieces, form.capstones] = standard;}
}

export function resetForm(){
	localStorage.removeItem(STORAGE_KEY);
	Object.assign(form, DEFAULTS);
}

// the settings of the last seek, when the page opens
export function restoreForm(){
	const values = stored();
	if(!Object.keys(values).length){return;}
	fill(values);
	form.color = values.color || 'A';
}

// The seek the form describes, and the settings kept for next time
export function seekFromForm(): SeekRequest{
	localStorage.setItem(STORAGE_KEY, JSON.stringify({...current(), color: form.color}));
	const {increment, incrementScales} = parseIncrement(form.increment);
	return {
		size: Number(form.size),
		time: Number(form.time),
		increment,
		incrementScales,
		color: form.color as SeekRequest['color'],
		komi: Number(form.komi),
		pieces: Number(form.pieces),
		capstones: Number(form.capstones),
		unrated: Number(form.type) === 2,
		tournament: Number(form.type) === 1,
		triggerMove: Number(form.trigger_move) || 0,
		timeAmount: Number(form.time_amount) || 0,
		opening: form.opening as Opening,
		// the server takes letters, digits and _
		opponent: form.opponent.replace(/[^A-Za-z0-9_]/g, '')
	};
}

// The scratch board tab
export const scratch = reactive({size: '5' as Value, pieces: '21' as Value, capstones: '1' as Value, opening: 'swap'});

export function chooseScratchSize(size: Value){
	scratch.size = size;
	const standard = STANDARD_PIECES[Number(size)];
	if(standard){[scratch.pieces, scratch.capstones] = standard;}
}

// A challenge to a player: the form, with them as the only one who may accept
export function challenge(player: string){
	hideDialog('online-players-modal');
	form.opponent = player;
	showDialog('creategamemodal');
}
