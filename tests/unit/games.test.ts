import {describe, expect, it}from 'vitest';
import {dateFilter, emptySearch, searchParams, validId, type GameRow}from '../../src/features/games/api.ts';
import {clockText, extraText, gamePTN, komiText, ptnFileName, ratingText, rulesLines, typeText}from '../../src/features/games/format.ts';

// a finished, rated 5x5 game; each test changes what it's about
const game = (changes: Partial<GameRow> = {}): GameRow => ({
	id: 42, date: Date.UTC(2024, 0, 31, 17, 5, 9), size: 5, player_white: 'alice', player_black: 'bob',
	notation: 'P A1,P E5,P C3 C,M A1 A2 1,P B2 W,M C3 C1 1 1', result: 'R-0', timertime: 600, timerinc: 20,
	rating_white: 1600, rating_black: 1500, rating_change_white: 75, rating_change_black: -75,
	unrated: 0, tournament: 0, increment_scales: 0, komi: 0, pieces: -1, capstones: -1,
	extra_time_amount: 0, extra_time_trigger: 0, opening: 'swap', ...changes
});

describe('a game as PTN', () => {
	it('has the tags and numbered moves, as the API\'s PTN, in the short move form', () => {
		expect(gamePTN(game())).toBe([
			'[Site "PlayTak.com"]', '[Event "Online Play"]', '[Date "2024.01.31"]', '[Time "17:05:09"]',
			'[Player1 "alice"]', '[Rating1 "1600"]', '[Player2 "bob"]', '[Rating2 "1500"]', '[Clock "10:0 +20"]',
			'[Result "R-0"]', '[Size "5"]', '[Komi "0"]', '[Flats "21"]', '[Caps "1"]', '',
			'', '1. a1 e5', '2. Cc3 a1+', '3. Sb2 2c3-11', 'R-0', ''
		].join('\n'));
	});

	it('writes komi in flats, the opening when not swap, double black stack\'s first ply, the n and extra time', () => {
		const ptn = gamePTN(game({komi: 5, opening: 'double black stack', increment_scales: 1, timerinc: 2, extra_time_trigger: 35, extra_time_amount: 300, timertime: 5400}));
		expect(ptn).toContain('[Komi "2.5"]');
		expect(ptn).toContain('[Opening "double black stack"]');
		expect(ptn).toContain('[Clock "1:30:0 +2n @35 +5:0"]');
		expect(ptn).toContain('\n1. 2a1 e5\n');
	});

	it('hides the names of the anonymised early games, and has no moves for a game without any', () => {
		const ptn = gamePTN(game({date: Date.UTC(2016, 2, 14), notation: '', result: '0-0', rating_white: 0, rating_black: 0}));
		expect(ptn).toContain('[Player1 "Anon"]\n[Player2 "Anon"]');
		expect(ptn).not.toContain('Rating1');
		expect(ptn.endsWith('\n\n\n0-0\n')).toBe(true);
	});

	it('is saved under the players and the game\'s start', () => {
		expect(ptnFileName(game())).toBe('alice vs bob 2024.01.31 17.05.ptn');
	});
});

describe('a game\'s row', () => {
	it('shows the rules that differ: komi, pieces and the opening', () => {
		expect(rulesLines(game())).toEqual([]);
		expect(rulesLines(game({komi: 3, pieces: 20, capstones: 1, opening: 'double black stack'}))).toEqual(['Komi: 1.5', 'Pieces: 20/1', 'Double Black Stack']);
		expect(komiText(4)).toBe('2.0');
	});

	it('shows the clock, n for a scaling increment, extra time, and none before clocks were kept', () => {
		expect(clockText(game())).toBe('10 + 20');
		expect(clockText(game({timerinc: 0}))).toBe('10 min');
		expect(clockText(game({increment_scales: 1, timerinc: 1}))).toBe('10 + n');
		expect(clockText(game({increment_scales: 1, timerinc: 2}))).toBe('10 + 2n');
		expect(extraText(game({extra_time_trigger: 35, extra_time_amount: 300}))).toBe('+5 min @35');
		// a trigger without an amount isn't extra time
		expect(extraText(game({extra_time_trigger: 35}))).toBe('');
		expect(clockText(game({date: Date.UTC(2016, 0, 1)}))).toBe('');
	});

	it('shows the type', () => {
		expect([game(), game({unrated: 1}), game({tournament: 1, unrated: 1})].map(typeText)).toEqual(['Normal', 'Unrated', 'Tournament']);
	});

	it('shows each rating with its change, +? before the rating job, and the rating alone when the game can\'t count', () => {
		expect([ratingText(game(), 'white'), ratingText(game(), 'black')]).toEqual(['1600 +7.5', '1500 -7.5']);
		expect(ratingText(game({rating_change_white: -1000, rating_change_black: -1000}), 'white')).toBe('1600 +?');
		for(const changes of [{size: 4}, {unrated: 1}, {rating_black: 0}, {result: '0-0'}, {notation: 'P A1'}, {rating_change_white: -2000, rating_change_black: -2000}]){
			expect(ratingText(game(changes), 'white')).toBe('1600');
		}
		expect(ratingText(game({rating_white: 50}), 'white')).toBe('');
	});
});

describe('the games search', () => {
	it('takes one ID, a range or a list', () => {
		expect(['', '5', '5-10', '5,7,9'].map(validId)).toEqual([true, true, true, true]);
		expect(['5-', '-5', '5,,7', '5-7-9', 'a', '5, 7'].map(validId)).toEqual([false, false, false, false, false, false]);
	});

	it('sends the days as the API\'s ms range in UTC, both included, or one open end', () => {
		const start = Date.UTC(2024, 0, 1), end = Date.UTC(2024, 1, 1) - 1;
		expect(dateFilter('2024-01-01', '2024-01-31')).toBe(`${start}-${end}`);
		// either way round
		expect(dateFilter('2024-01-31', '2024-01-01')).toBe(`${start}-${end}`);
		expect(dateFilter('2024-01-01', '')).toBe(`>${start - 1}`);
		expect(dateFilter('', '2024-01-31')).toBe(`<${end + 1}`);
		expect(dateFilter('', '')).toBe('');
		expect(dateFilter('soon', '')).toBe('');
	});

	it('sends what\'s set, the dates as date, and mirror when on', () => {
		expect(searchParams(emptySearch())).toEqual({mirror: 'true'});
		expect(searchParams({...emptySearch(), player_white: 'bob', size: '6', from: '2024-01-01', mirror: false}))
			.toEqual({player_white: 'bob', size: '6', date: `>${Date.UTC(2024, 0, 1) - 1}`});
		// komi in half flats, and 0 is a filter, not "any"
		expect(searchParams({...emptySearch(), komi: '4'})).toEqual({komi: '4', mirror: 'true'});
		expect(searchParams({...emptySearch(), komi: '0'})).toEqual({komi: '0', mirror: 'true'});
	});
});
