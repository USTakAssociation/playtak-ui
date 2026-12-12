// PTN and TPS: reading saved games and positions, and converting moves to and from server notation.

// A PTN tag: [Name "value"]; the value may be empty ([Result ""] mid-game). Shared by header and body
// parsing; each builds its own flagged copy so they don't share lastIndex.
const PTN_TAG_RE = /\[(\S+)\s+"([^"]*)"\]/;

export interface ParsedPTN {
	tags: Record<string, string>;
	moves: string[];
}

export function parsePTN(text: string): ParsedPTN{
	text = text.replace(/\r/g, '').replace(/\{[^}]+\}/gm, '');
	const body = text.replace(new RegExp(PTN_TAG_RE.source, 'g'), '').trim();
	return {tags: parsePTNHeader(text), moves: parsePTNMoves(body)};
}

export function parsePTNHeader(header: string): Record<string, string>{
	const tags: Record<string, string> = {};
	const re = new RegExp(PTN_TAG_RE.source, 'gm');
	let match;
	while((match = re.exec(header)) !== null){tags[match[1]] = match[2];}
	return tags;
}

// the plies, without move numbers or empty tokens
export function parsePTNMoves(body: string): string[]{
	return body.split(/\s+/).filter((tok) => tok !== '' && !/\d+\./.test(tok));
}

// Placement ("a1", "Sc3") or movement ("3c3>111", "a1+"). Ranks and drops are 1-8. Count and drops are
// optional ("a1+" moves one, "3a1+" drops all three); the caller fills them in.
const PTN_PLACEMENT_RE = /^([SFC]?)([a-h])([1-8])$/;
const PTN_MOVEMENT_RE = /^([1-9]?)([a-h])([1-8])([><+-])([1-8]*)$/;

export function matchPTNPlacement(move: string): RegExpExecArray | null{
	return PTN_PLACEMENT_RE.exec(move);
}

export function matchPTNMovement(move: string): RegExpExecArray | null{
	return PTN_MOVEMENT_RE.exec(move);
}

// "3:0:0", "10:0", "30": h:m:s, m:s, s
function ptnDurationToSeconds(text: string): number{
	return text.split(':').reduce((total, part) => total * 60 + (parseInt(part, 10) || 0), 0);
}

export interface PTNClock {
	time: number;
	increment: number;
	incrementScales: boolean;
	triggerMove: number;
	timeAmount: number;
}

// The Clock tag is a time control: base, optional increment ("n" scales it by move), optional "@move +time"
// bonus, e.g. "10:0 +20 @35 +10:0". Null without a base, so callers keep their defaults.
export function parsePTNClock(clock: string | undefined): PTNClock | null{
	if(!clock){return null;}
	const match = String(clock).trim().match(/^(\d+(?::\d+){0,2})(?:\s*\+(\d+)(n)?)?(?:\s*@(\d+)\s*\+(\d+(?::\d+){0,2}))?/i);
	if(!match){return null;}
	return {
		time: ptnDurationToSeconds(match[1]),
		increment: match[2] ? parseInt(match[2], 10) : 0,
		incrementScales: Boolean(match[3]),
		triggerMove: match[4] ? parseInt(match[4], 10) : 0,
		timeAmount: match[5] ? ptnDurationToSeconds(match[5]) : 0
	};
}

// Server notation (comma-separated) to PTN (space-separated).
// From https://gist.github.com/gruppler/031b8863b9439700d5ab30694aab0b9d
export function toPTN(notation: string): string{
	return notation.split(',').map((ply) => ply
		.replace(/^P ([A-H][1-8]) ?(C|W)?/, (_, sq: string, type?: string) => (type ? type.replace('W', 'S') : '') + sq.toLowerCase())
		.replace(/^M ([A-H][1-8]) ([A-H][1-8])(( \d)+)/, (_, sq1: string, sq2: string, dropText: string) => {
			const drops = dropText.split(' ');
			const total = String(drops.reduce((sum, count) => sum + Number(count), 0));
			const a = Number(sq1[0] !== sq2[0]);
			const b = Number(a ? sq1[0] < sq2[0] : sq1[1] < sq2[1]);
			const direction = [['-', '+'], ['<', '>']][a][b];
			const joined = drops.join('');
			return (Number(total) > 1 ? total : '') + sq1.toLowerCase() + direction + (joined !== total ? joined : '');
		})).join(' ');
}

// PTN (space-separated) to server notation (comma-separated)
export function fromPTN(notation: string): string{
	const atoi = (coord: string) => ['ABCDEFGH'.indexOf(coord[0]), parseInt(coord[1], 10) - 1];
	const itoa = ([x, y]: number[]) => 'ABCDEFGH'[x] + (y + 1);
	return notation.split(' ').map((ply) => {
		const matchData = ply.match(/(\d)?([CS])?([a-h])([1-8])(([<>+-])([1-8]+)?(\*)?)?/i);
		if(!matchData){throw new Error('Invalid PTN format');}
		const [, pieceCount, specialPiece, column, row, movement, direction, drops] = matchData;
		const sq1 = column.toUpperCase() + row;
		if(!movement){
			return `P ${sq1}` + (specialPiece === 'S' ? ' W' : specialPiece === 'C' ? ' C' : '');
		}
		const dropList = drops || pieceCount || '1';
		const distance = dropList.length;
		const sq2 = atoi(sq1);
		if(direction === '+'){sq2[1] += distance;}
		else if(direction === '-'){sq2[1] -= distance;}
		else if(direction === '>'){sq2[0] += distance;}
		else if(direction === '<'){sq2[0] -= distance;}
		return `M ${sq1} ${itoa(sq2)} ${dropList.split('').join(' ')}`;
	}).join(',');
}

export interface ParsedTPS {
	grid: string[][];
	player: number;
	linenum: number;
	size: number;
	error?: string;
}

// From tps-ninja; "-" works in place of "/", for TPS passed in a URL
export function parseTPS(tps: string): ParsedTPS{
	const matchData = tps.toUpperCase().match(/^([X1-8SC,/-]+)\s+([12])\s+(\d+)$/);
	if(!matchData){return {error: 'Invalid TPS notation'} as ParsedTPS;}
	const grid = matchData[1]
		.replace(/X(\d+)/g, (_, count: string) => Array(Math.max(Number(count), 1)).fill('X').join(','))
		.split(/[/-]/)
		.reverse()
		.map((row) => row.split(','));
	const result: ParsedTPS = {grid, player: Number(matchData[2]), linenum: Number(matchData[3]), size: grid.length};
	const validCell = /^(X|[12]+[SC]?)$/;
	if(grid.some((row) => row.length !== result.size || row.some((cell) => !validCell.test(cell)))){
		result.error = 'Invalid TPS notation';
	}
	return result;
}
