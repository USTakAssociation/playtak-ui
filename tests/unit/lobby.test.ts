import {beforeEach, describe, expect, it}from 'vitest';
import {createPinia, setActivePinia}from 'pinia';
import {useLobbyStore}from '../../src/features/lobby/store.ts';
import {useSessionStore}from '../../src/features/session/store.ts';
import {extraTime, ratingAgainst, rules, timeControl}from '../../src/features/lobby/format.ts';
import type {GameRules, Seek}from '../../src/shared/protocol/protocol.ts';

const standard: GameRules = {size: 5, time: 600, increment: 30, incrementScales: false, komi: 0, pieces: 21, capstones: 1, unrated: false, tournament: false, triggerMove: 0, timeAmount: 0, opening: 'swap'};
const seek = (id: number, player: string, more: Partial<Seek> = {}): Seek => ({...standard, id, player, color: 'A', opponent: null, bot: false, ...more});

// ratings that return when the test says
let answers: Map<string, (r: number) => void>;
let lobby: ReturnType<typeof useLobbyStore>;

beforeEach(() => {
	setActivePinia(createPinia());
	answers = new Map();
	lobby = useLobbyStore();
	lobby.connect({
		rating: (player) => new Promise((resolve) => answers.set(player, resolve)),
		acceptSeek(){}, removeSeek(){}, observe(){}, challenge(){}, message(){}
	});
	useSessionStore().name = 'me';
});

describe('the lobby', () => {
	it('lists a seek once its rating loads, and not if it was removed meanwhile', async() => {
		const shown = lobby.addSeek(seek(1, 'bob'));
		const gone = lobby.addSeek(seek(2, 'carol'));
		lobby.removeSeek(2);
		answers.get('bob')!(1200);
		answers.get('carol')!(1300);
		await Promise.all([shown, gone]);
		expect(lobby.seeks.map((s) => [s.id, s.rating])).toEqual([[1, 1200]]);
	});

	it('shows seeks open to you or yours, strongest first, players apart from bots', async() => {
		const seeks = [
			seek(1, 'al', {}), seek(2, 'Bo', {}), seek(3, 'cy', {opponent: 'ME'}),
			seek(4, 'di', {opponent: 'erin'}), seek(5, 'me', {opponent: 'erin'}), seek(6, 'bot', {bot: true})
		];
		const added = seeks.map((s) => lobby.addSeek(s));
		for(const [player, rating] of [['al', 1000], ['Bo', 1000], ['cy', 1500], ['di', 2000], ['me', 900], ['bot', 1800]] as const){answers.get(player)!(rating);}
		await Promise.all(added);
		expect(lobby.playerSeeks.map((s) => s.id)).toEqual([3, 1, 2, 5]);
		expect(lobby.botSeeks.map((s) => s.id)).toEqual([6]);
		expect(lobby.hasPrivateSeek).toBe(true);
	});
});

describe('the lists\' wording', () => {
	it('writes time, extra time and the rules that differ', () => {
		expect(timeControl(standard)).toBe('10 + 30');
		expect(timeControl({...standard, increment: 2, incrementScales: true})).toBe('10 + 2n');
		expect(timeControl({...standard, increment: 0})).toBe('10 min');
		expect(extraTime({triggerMove: 35, timeAmount: 300})).toBe('+5 min @35');
		expect(extraTime({triggerMove: 35, timeAmount: 10})).toBe('+10s @35');
		expect(extraTime({triggerMove: 0, timeAmount: 300})).toBeNull();
		expect(rules({...standard, komi: 3, size: 6, opening: 'double black stack'}).lines).toEqual(['Komi: 1.5', 'Pieces: 21/1', 'Double Black Stack']);
	});

	it('compares a rating with yours in steps of 150', () => {
		expect(ratingAgainst(1460, 1000)).toEqual({mark: 'up', text: 'This player is much stronger than you'});
		expect(ratingAgainst(850, 1000)).toEqual({mark: 'down', text: 'This player is a bit weaker than you'});
		expect(ratingAgainst(1149, 1000)).toEqual({mark: 'equal', text: 'This player is approximately your level'});
	});
});
