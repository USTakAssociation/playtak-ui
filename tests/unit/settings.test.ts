import {beforeEach, describe, expect, it, vi}from 'vitest';
import {createPinia, setActivePinia}from 'pinia';
import {defaults, migrate, validate}from '../../src/features/settings/schema.ts';
import {STORAGE_KEY, useSettingsStore}from '../../src/features/settings/store.ts';

let storage: Map<string, string>;

beforeEach(() => {
	storage = new Map();
	const fake = {
		getItem: (k: string) => storage.get(k) ?? null,
		setItem: (k: string, v: string) => void storage.set(k, String(v)),
		removeItem: (k: string) => void storage.delete(k)
	};
	// Object.keys(localStorage) lists the saved keys, as in a browser
	vi.stubGlobal('localStorage', new Proxy(fake, {
		ownKeys: () => [...storage.keys()],
		getOwnPropertyDescriptor: (_, k) => storage.has(String(k)) ? {enumerable: true, configurable: true, value: storage.get(String(k))} : undefined
	}));
	setActivePinia(createPinia());
});

const saved = () => JSON.parse(storage.get(STORAGE_KEY)!);

describe('settings from the keys saved before version 1', () => {
	it('reads each old key into its typed setting', () => {
		expect(migrate({
			theme: 'dark-theme', sound: 'false', chat_size: '240', showchath: 'hide', '2d_board': 'true',
			'2d-perspective': '6', piece_size: '70', board_style_white2: 'simple', board_style_black2: 'sand-velvet',
			light_angle: '45', settings_group_lighting: 'false', settings_group_board: 'true', boardOverlayId: 'none'
		})).toEqual({
			theme: 'dark', sound: false, chatWidth: 240, chatShownWide: false, board2D: true, ninjaPerspective: 6, pieceSize: 70,
			boardStyleWhite: 'white-simple', boardStyleBlack: 'sand-velvet', overlay: 'none',
			lighting: {...defaults().lighting, angle: 45}, settingsGroups: {lighting: false, board: true}
		});
	});

	it('skips what does not read as a setting: the login, uploads, nonsense', () => {
		expect(migrate({
			usr: 'me', token: 'x', customPieces: '["a"]', a: 'data:', hovertext: 'maybe', piece_size: 'big',
			// a slider wrote the border size here by mistake
			borderColor: '4', letterColor: '#123abc', light_fill: '',
			// a theme's own background, saved as if chosen
			clearcolor: '#453a3a'
		})).toEqual({letterColor: '#123abc'});
		expect(migrate({clearcolor: '#102030'})).toEqual({clearColor: '#102030'});
	});
});

describe('settings from a file', () => {
	it('keeps only known settings of the right type', () => {
		expect(validate({
			sound: false, pieceSize: '70', theme: null, nope: 1, hoverText: null, ninjaTheme: null,
			lighting: {angle: 30, bogus: 1, fill: 'x'}, settingsGroups: {a: true, b: 'no'}
		})).toEqual({sound: false, theme: null, hoverText: null, lighting: {...defaults().lighting, angle: 30}, settingsGroups: {a: true}});
		expect(validate([1])).toEqual({});
	});

	it('holds numbers to their sliders\' limits, menu indexes whole, and drops ones that aren\'t numbers at all', () => {
		expect(validate({
			chatWidth: 5000, pieceSize: 1, animationSpeed: 2.5, aniso: 2.6, renderScale: -3, perspective: Infinity,
			lighting: {brightness: 9999, warmth: -500, height: 300}
		})).toEqual({
			chatWidth: 500, pieceSize: 40, animationSpeed: 2.5, aniso: 3, renderScale: 0,
			lighting: {...defaults().lighting, brightness: 200, warmth: -100, height: 300}
		});
		expect(migrate({chat_size: '9', light_softness: '99'})).toEqual({chatWidth: 100, lighting: {...defaults().lighting, softness: 15}});
	});
});

describe('settings store', () => {
	it('moves today\'s keys over on the first visit, and saves only what differs from the defaults', () => {
		storage.set('piece_size', '70');
		storage.set('usr', 'me');
		const settings = useSettingsStore();
		expect(settings.values.pieceSize).toBe(70);
		expect(saved()).toEqual({version: 1, values: {pieceSize: 70}});
		// the old keys stay for an older build
		expect(storage.get('piece_size')).toBe('70');
		settings.values.pieceSize = 60;
		settings.values.lighting.angle = 10;
		expect(saved()).toEqual({version: 1, values: {lighting: {...defaults().lighting, angle: 10}}});
	});

	it('reads its own save, not the old keys, once it has one', () => {
		storage.set(STORAGE_KEY, JSON.stringify({version: 1, values: {sound: false}}));
		storage.set('piece_size', '70');
		const settings = useSettingsStore();
		expect([settings.values.sound, settings.values.pieceSize]).toEqual([false, 60]);
	});

	it('imports a file from this version or an older one, and refuses anything else', () => {
		const settings = useSettingsStore();
		settings.values.sound = false;
		expect(settings.importFile(JSON.stringify({version: 1, values: {pieceSize: 50}}))).toBe(true);
		expect([settings.values.sound, settings.values.pieceSize]).toEqual([true, 50]);
		expect(settings.importFile(JSON.stringify({light_angle: '45', piece_size: '70'}))).toBe(true);
		expect([settings.values.lighting.angle, settings.values.pieceSize]).toEqual([45, 70]);
		expect(settings.importFile('not json')).toBe(false);
		expect(settings.importFile('[1]')).toBe(false);
		expect(settings.values.pieceSize).toBe(70);
	});

	it('exports every setting, sorted, and reads its own export back', () => {
		const settings = useSettingsStore();
		settings.values.chatWidth = 300;
		const file = settings.exportFile();
		expect(Object.keys(JSON.parse(file).values)).toEqual(Object.keys(defaults()).sort((a, b) => a.localeCompare(b)));
		settings.resetAll();
		expect(settings.values.chatWidth).toBe(180);
		settings.importFile(file);
		expect(settings.values.chatWidth).toBe(300);
	});
});
