// Every setting: type, default, and how its pre-v1 key reads. null means not chosen: the page works it out.

type Kind = 'boolean' | 'number' | 'string' | 'record';

interface Definition<T>{
	kind: Kind;
	default: T;
	// the pre-v1 key and how its text reads; undefined if it doesn't
	old?: string;
	parse?: (text: string) => T | undefined;
	// a number's limits, as its slider has them; whole for a menu's index
	range?: Range;
}
interface Range{min: number; max: number; whole?: boolean}

const bool = (text: string) => text === 'true' ? true : text === 'false' ? false : undefined;
const num = (text: string) => text.trim() !== '' && Number.isFinite(Number(text)) ? Number(text) : undefined;
const str = (text: string) => text || undefined;
const color = (text: string) => /^#[0-9a-f]{6}$/i.test(text) ? text : undefined;
const shown = (text: string) => text === 'show' ? true : text === 'hide' ? false : undefined;

function setting<T>(kind: Kind, value: T, old?: string, parse?: (text: string) => T | undefined, range?: Range): Definition<T>{
	return {kind, default: value, old, parse, range};
}
const range = (min: number, max: number, whole = false): Range => ({min, max, whole});

export const lightNames = ['brightness', 'shadow', 'angle', 'direction', 'point', 'height', 'fill', 'warmth', 'softness', 'table', 'exposure'] as const;
export type LightName = typeof lightNames[number];
// each lighting slider's limits
export const lightRanges: Record<LightName, Range> = {
	brightness: range(20, 200), shadow: range(50, 300), angle: range(0, 60), direction: range(0, 355), point: range(0, 40),
	height: range(100, 1500), fill: range(0, 300), warmth: range(-100, 100), softness: range(1, 15), table: range(10, 150),
	exposure: range(20, 200)
};

export const definitions = {
	// the interface
	theme: setting<'dark' | 'light' | null>('string', null, 'theme', (t) => t === 'dark-theme' ? 'dark' : t === 'light-theme' ? 'light' : undefined),
	sound: setting('boolean', true, 'sound', bool),
	hideLanding: setting('boolean', false, 'disable-landing', bool),
	hideChatTimes: setting('boolean', false, 'hide-chat-time', bool),
	hideSendButton: setting('boolean', false, 'hide-send', bool),
	chatWidth: setting('number', 180, 'chat_size', num, range(100, 500)),
	// null: on unless on a phone
	hoverText: setting<boolean | null>('boolean', null, 'hovertext', bool),
	// chat and move list open, wide and tall screens; null: open if the window is wide enough
	chatShownWide: setting<boolean | null>('boolean', null, 'showchath', shown),
	chatShownTall: setting<boolean | null>('boolean', null, 'showchatv', shown),
	notationShownWide: setting<boolean | null>('boolean', null, 'shownotationh', shown),
	notationShownTall: setting<boolean | null>('boolean', null, 'shownotationv', shown),
	// open drawer groups, by name; from settings_group_<name>
	settingsGroups: setting<Record<string, boolean>>('record', {}),
	// null: the 2D board on a phone, 3D elsewhere
	board2D: setting<boolean | null>('boolean', null, '2d_board', bool),

	// the 2D board (PTN Ninja); null leaves PTN Ninja's own default
	ninjaTheme: setting('string', 'aaron', '2d-theme', str),
	ninjaCustomTheme: setting<string | null>('string', null, '2d-custom-theme', str),
	ninjaBoard3D: setting<boolean | null>('boolean', null, '2d-board-3d', bool),
	ninjaOrthographic: setting<boolean | null>('boolean', null, '2d-ortho', bool),
	ninjaPerspective: setting<number | null>('number', null, '2d-perspective', num, range(1, 10)),
	ninjaAnimations: setting<boolean | null>('boolean', null, '2d-animations', bool),
	ninjaAxisLabels: setting<boolean | null>('boolean', null, '2d-axis', bool),
	ninjaAxisLabelsSmall: setting<boolean | null>('boolean', null, '2d-axis-small', bool),
	ninjaHighlightSquares: setting<boolean | null>('boolean', null, '2d-last-move-highlight', bool),
	ninjaHeader: setting('boolean', true, '2d-header', bool),

	// the 3D board
	animations: setting('boolean', true, 'animations_enabled', bool),
	animationSpeed: setting('number', 1, 'animation_speed', num, range(0.5, 3)),
	shadows: setting('boolean', true, 'shadows_enabled', bool),
	lightFollowsCamera: setting('boolean', false, 'light_follows_camera', bool),
	// the lighting sliders; read from light_<name>
	lighting: setting<Record<LightName, number>>('record', {
		brightness: 100, shadow: 100, angle: 0, direction: 0, point: 1, height: 800,
		fill: 100, warmth: 0, softness: 6, table: 75, exposure: 100
	}),
	toneMapping: setting('string', 'NoToneMapping', 'tone_mapping', str),
	shadowMapSize: setting('number', 2048, 'shadow_map_size', num, range(1024, 4096)),
	// null: the theme's background. A saved theme background reads as not chosen.
	clearColor: setting<string | null>('string', null, 'clearcolor', (t) => ['#dddddd', '#453a3a'].includes(t.toLowerCase()) ? undefined : color(t)),
	diagonalWalls: setting('boolean', true, 'diagonal_walls', bool),
	pieceSize: setting('number', 60, 'piece_size', num, range(40, 80)),
	// null: shown on a phone in the dark theme, hidden otherwise
	showTable: setting<boolean | null>('boolean', null, 'show_table', bool),
	showLastMove: setting('boolean', true, 'show_last_move_highlight', bool),
	// null: the default style
	pieceStyleWhite: setting<string | null>('string', null, 'piece_style_white3', str),
	pieceStyleBlack: setting<string | null>('string', null, 'piece_style_black3', str),
	// the uploaded piece image in use, by name
	customPieceWhite: setting<string | null>('string', null, 'set_custom_piece_white', str),
	customPieceBlack: setting<string | null>('string', null, 'set_custom_piece_black', str),
	boardStyleWhite: setting<string | null>('string', null, 'board_style_white2', (t) => t === 'simple' ? 'white-simple' : str(t)),
	boardStyleBlack: setting<string | null>('string', null, 'board_style_black2', (t) => t === 'simple' ? 'black-simple' : str(t)),
	// null: the overlay's colors
	borderColor: setting<string | null>('string', null, 'borderColor', color),
	letterColor: setting<string | null>('string', null, 'letterColor', color),
	hideBorderText: setting('boolean', false, 'hideBorderText', bool),
	// a preset overlay's id, or "none"; null: the default overlay
	overlay: setting<string | null>('string', null, 'boardOverlayId', str),
	autoRotate: setting('boolean', true, 'auto_rotate', bool),
	antialiasing: setting('boolean', true, 'antialiasing_mode', bool),
	// anisotropic filtering, 0 to 3: off, 4x, 8x, 16x
	aniso: setting('number', 3, 'aniso', num, range(0, 3, true)),
	// rendering scale, 0 to 4: 0.5x to 2x
	renderScale: setting('number', 2, 'scale', num, range(0, 4, true)),
	perspective: setting('number', 80, 'perspective', num, range(0, 150)),
	fixedCamera: setting('boolean', false, 'fixedcamera', bool),
	clickThrough: setting('boolean', true, 'clickthrough', bool)
};

export type SettingName = keyof typeof definitions;
export type Settings = {[K in SettingName]: typeof definitions[K]['default']};

export function defaults(): Settings{
	return Object.fromEntries(Object.entries(definitions).map(([name, d]) => [name, structuredClone(d.default)])) as Settings;
}

// Settings from their pre-v1 keys, saved or in an old export. Only valid values are taken.
export function migrate(old: Record<string, unknown>): Partial<Settings>{
	const text = (key: string) => typeof old[key] === 'string' ? old[key] as string : undefined;
	const values: Record<string, unknown> = {};
	for(const [name, d]of Object.entries(definitions) as [SettingName, Definition<unknown>][]){
		const saved = d.old === undefined ? undefined : text(d.old);
		const value = saved === undefined ? undefined : d.parse!(saved);
		if(value !== undefined){values[name] = within(d.range, value);}
	}
	const lighting: Partial<Record<LightName, number>> = {};
	for(const light of lightNames){
		const value = num(text(`light_${light}`) ?? '');
		if(value !== undefined){lighting[light] = within(lightRanges[light], value);}
	}
	if(Object.keys(lighting).length){values.lighting = {...definitions.lighting.default, ...lighting};}
	const groups = Object.fromEntries(Object.keys(old)
		.filter((key) => key.startsWith('settings_group_') && bool(text(key) ?? '') !== undefined)
		.map((key) => [key.slice('settings_group_'.length), bool(text(key)!)]));
	if(Object.keys(groups).length){values.settingsGroups = groups;}
	return values as Partial<Settings>;
}

// a number brought within its limits (rounded, for an index); anything else as it is
function within<T>(limits: Range | undefined, value: T): T{
	if(!limits || typeof value !== 'number' || !Number.isFinite(value)){return value;}
	const fitted = Math.max(limits.min, Math.min(value, limits.max));
	return (limits.whole ? Math.round(fitted) : fitted) as T;
}

// A v1 file or save, keeping known names with the right type and numbers within their limits: a file may come
// from anyone.
export function validate(values: unknown): Partial<Settings>{
	if(!isObject(values)){return {};}
	const valid: Record<string, unknown> = {};
	for(const [name, value]of Object.entries(values)){
		const d = (definitions as Record<string, Definition<unknown>>)[name];
		if(!d){continue;}
		if(name === 'lighting' && isObject(value)){
			const known = Object.entries(value).filter(([k, v]) => (lightNames as readonly string[]).includes(k) && typeof v === 'number' && Number.isFinite(v))
				.map(([k, v]) => [k, within(lightRanges[k as LightName], v)]);
			valid[name] = {...definitions.lighting.default, ...Object.fromEntries(known)};
		}
		else if(name === 'settingsGroups' && isObject(value)){
			valid[name] = Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === 'boolean'));
		}
		else if(d.kind === 'number' && typeof value === 'number' && !Number.isFinite(value)){
			continue;
		}
		else if(d.kind !== 'record' && (typeof value === d.kind || (value === null && d.default === null))){
			valid[name] = within(d.range, value);
		}
	}
	return valid as Partial<Settings>;
}

function isObject(value: unknown): value is Record<string, unknown>{
	return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
