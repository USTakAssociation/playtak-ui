// The rules of Tak, with no DOM, three.js or network: the old client's board.js mixed these
// with drawing and input. Moves come in the server's format ("P A1 W", "M A1 A3 1 1").

export type Color = 'white' | 'black';
export type Stone = 'flat' | 'wall' | 'cap';
export type Opening = 'swap' | 'double black stack';
export interface Piece {color: Color; stone: Stone}
// R-0 road, F-0 flats, 1/2-1/2 draw; the server adds 1-0 / 0-1 for resignation, time and abandonment
export type Result = 'R-0' | '0-R' | 'F-0' | '0-F' | '1/2-1/2';

export interface GameOptions {
	size: number;
	// in half flats, as the server sends it: 4 means black gets 2 flats
	komi?: number;
	// flats and capstones per player; the size's defaults when missing, as the server does
	pieces?: number;
	capstones?: number;
	opening?: Opening;
	// a game picked up part way, as from a TPS: the position (as position() writes it) and the ply it is at
	start?: {position: string[]; ply: number};
}

export class IllegalMove extends Error {}

// [flats, capstones] per player by board size
export const STANDARD_PIECES: Record<number, [number, number]> = {3: [10, 0], 4: [15, 0], 5: [21, 1], 6: [30, 1], 7: [40, 2], 8: [50, 2]};
const DIRECTIONS = {'+': [0, 1], '-': [0, -1], '>': [1, 0], '<': [-1, 0]} as const;

interface Snapshot {board: Piece[][][]; reserves: Record<Color, {flats: number; caps: number}>; result: Result | null; ptn: string}

export class TakGame {
	readonly size: number;
	readonly komi: number;
	readonly opening: Opening;
	// board[file][rank] is a stack, bottom first; file 0 is a, rank 0 is 1
	board: Piece[][][];
	reserves: Record<Color, {flats: number; caps: number}>;
	result: Result | null = null;
	// one entry per ply played, so undo can step back
	private history: Snapshot[] = [];
	// plies before this game object took over, for a game started from a position
	private readonly startPly: number;

	constructor(options: GameOptions){
		const {size} = options;
		if(!STANDARD_PIECES[size]){throw new RangeError(`board size ${size} is not 3 to 8`);}
		this.size = size;
		this.komi = options.komi ?? 0;
		this.opening = options.opening ?? 'swap';
		// same overrides as the old client: fewer than 10 flats means "use the default"
		const flats = options.pieces !== undefined && options.pieces >= 10 ? options.pieces : STANDARD_PIECES[size][0];
		const caps = options.capstones !== undefined && options.capstones >= 0 ? options.capstones : STANDARD_PIECES[size][1];
		this.board = Array.from({length: size}, () => Array.from({length: size}, () => []));
		this.reserves = {white: {flats, caps}, black: {flats, caps}};
		this.startPly = options.start?.ply ?? 0;
		if(options.start){
			const {position} = options.start;
			if(position.length !== size * size){throw new RangeError(`a ${size}x${size} position has ${size * size} squares, not ${position.length}`);}
			position.forEach((square, i) => {
				for(const l of square){
					const piece = pieceOf(l);
					this.board[Math.floor(i / size)][i % size].push(piece);
					const reserve = this.reserves[piece.color];
					if(piece.stone === 'cap'){reserve.caps--;}
					else{reserve.flats--;}
				}
			});
			// a position may already be over: the player who just moved made it
			this.result = this.checkResult(other(this.toMove));
		}
	}

	get ply(): number{return this.startPly + this.history.length;}
	get toMove(): Color{return this.ply % 2 === 0 ? 'white' : 'black';}
	// PTN of every ply played so far, written the way the old client writes it
	get moves(): string[]{return this.history.map((s) => s.ptn);}

	// Plays one ply in the server's format. Throws IllegalMove and changes nothing if it is not legal.
	play(move: string): void{
		if(this.result){throw new IllegalMove(`the game is over (${this.result})`);}
		const parts = move.trim().split(/\s+/);
		if(parts[0] === 'P' && parts.length >= 2){
			this.place(this.square(parts[1]), parts[2] === 'W' ? 'wall' : parts[2] === 'C' ? 'cap' : 'flat');
		}
		else if(parts[0] === 'M' && parts.length >= 4){
			this.move(this.square(parts[1]), this.square(parts[2]), parts.slice(3).map(Number));
		}
		else{
			throw new IllegalMove(`cannot read move "${move}"`);
		}
	}

	undo(): void{
		const last = this.history.pop();
		if(!last){throw new IllegalMove('no move to undo');}
		this.board = last.board;
		this.reserves = last.reserves;
		this.result = last.result;
	}

	// Whether play(move) would be accepted, without playing it.
	isLegal(move: string): boolean{
		try{
			this.play(move);
		}
		catch(e){
			if(e instanceof IllegalMove){return false;}
			throw e;
		}
		this.undo();
		return true;
	}

	// Whether the player to move may lift the stack on a square ("C3") to move it.
	canPickUp(square: string): boolean{
		if(this.result || this.ply < 2){return false;}
		const [file, rank] = this.square(square);
		const stack = this.board[file][rank];
		return stack.length > 0 && stack[stack.length - 1].color === this.toMove;
	}

	// Whether the player to move has this kind of stone to place somewhere, whatever the square.
	canPlace(stone: Stone): boolean{
		if(this.result){return false;}
		const opening = this.ply < 2;
		if(opening && stone !== 'flat'){return false;}
		const reserve = this.reserves[opening ? other(this.toMove) : this.toMove];
		return stone === 'cap' ? reserve.caps > 0 : reserve.flats > 0;
	}

	// One string per square, bottom piece first: P/p flat, W/w wall, C/c cap, upper case white.
	// Ordered file by file (a1, a2, ... b1, ...), the same as the old client's board_history.
	position(): string[]{
		return this.board.flatMap((file) => file.map((stack) => stack.map(letter).join('')));
	}

	private place(sq: [number, number], stone: Stone): void{
		const [file, rank] = sq;
		const stack = this.board[file][rank];
		if(stack.length){throw new IllegalMove(`${name(sq)} is not empty`);}
		const opening = this.ply < 2;
		if(opening && stone !== 'flat'){throw new IllegalMove('the first two plies place flats');}
		// in the first two plies each player places one of the other's flats
		const color = opening ? other(this.toMove) : this.toMove;
		const reserve = this.reserves[color];
		// Double Black Stack: white's first ply puts two black flats on the square
		const dbs = this.opening === 'double black stack' && this.ply === 0;
		const count = dbs ? 2 : 1;
		if(stone === 'cap' ? reserve.caps < 1 : reserve.flats < count){throw new IllegalMove(`${color} has no ${stone === 'cap' ? 'capstones' : 'flats'} left`);}
		const snapshot = this.snapshot(dbs ? '2' + name(sq) : (stone === 'wall' ? 'S' : stone === 'cap' ? 'C' : '') + name(sq));
		for(let i = 0; i < count; i++){stack.push({color, stone});}
		if(stone === 'cap'){reserve.caps--;}
		else{reserve.flats -= count;}
		this.finish(snapshot);
	}

	private move(from: [number, number], to: [number, number], drops: number[]): void{
		if(this.ply < 2){throw new IllegalMove('no stack moves in the first two plies');}
		const [f1, r1] = from;
		const [f2, r2] = to;
		const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1);
		const distance = Math.max(Math.abs(f2 - f1), Math.abs(r2 - r1));
		if((df && dr) || !distance){throw new IllegalMove(`${name(from)} to ${name(to)} is not a straight line`);}
		if(drops.length !== distance || drops.some((n) => !Number.isInteger(n) || n < 1)){throw new IllegalMove(`drops ${drops.join(' ')} do not cover ${name(from)} to ${name(to)}`);}
		const source = this.board[f1][r1];
		const carried = drops.reduce((a, b) => a + b, 0);
		if(!source.length || source[source.length - 1].color !== this.toMove){throw new IllegalMove(`${this.toMove} does not control ${name(from)}`);}
		if(carried > this.size || carried > source.length){throw new IllegalMove(`cannot carry ${carried} from ${name(from)}`);}
		const moving = source.slice(source.length - carried);
		for(let i = 0; i < drops.length; i++){
			const target = this.board[f1 + df * (i + 1)][r1 + dr * (i + 1)];
			const top = target[target.length - 1];
			if(top?.stone === 'cap'){throw new IllegalMove('cannot move onto a capstone');}
			// a capstone alone, on the last step, flattens a wall
			if(top?.stone === 'wall' && !(i === drops.length - 1 && drops[i] === 1 && moving[moving.length - 1].stone === 'cap')){
				throw new IllegalMove('cannot move onto a wall');
			}
		}
		const snapshot = this.snapshot(moveNotation(from, df, dr, drops, carried, source.length - carried));
		source.length -= carried;
		let next = 0;
		drops.forEach((n, i) => {
			const target = this.board[f1 + df * (i + 1)][r1 + dr * (i + 1)];
			const top = target[target.length - 1];
			if(top?.stone === 'wall'){target[target.length - 1] = {color: top.color, stone: 'flat'};}
			target.push(...moving.slice(next, next + n));
			next += n;
		});
		this.finish(snapshot);
	}

	private finish(snapshot: Snapshot): void{
		const mover = this.toMove;
		this.history.push(snapshot);
		this.result = this.checkResult(mover);
	}

	private checkResult(mover: Color): Result | null{
		const white = this.hasRoad('white'), black = this.hasRoad('black');
		// both roads at once: the player who moved wins
		if(white && black){return mover === 'white' ? 'R-0' : '0-R';}
		if(white){return 'R-0';}
		if(black){return '0-R';}
		const full = this.board.every((file) => file.every((stack) => stack.length));
		const outOfPieces = (['white', 'black'] as const).some((c) => this.reserves[c].flats + this.reserves[c].caps === 0);
		if(!full && !outOfPieces){return null;}
		let whiteFlats = 0, blackFlats = this.komi / 2;
		for(const file of this.board){
			for(const stack of file){
				const top = stack[stack.length - 1];
				if(top?.stone !== 'flat'){continue;}
				if(top.color === 'white'){whiteFlats++;}
				else{blackFlats++;}
			}
		}
		return whiteFlats === blackFlats ? '1/2-1/2' : whiteFlats > blackFlats ? 'F-0' : '0-F';
	}

	// a road joins opposite edges through flats and capstones of one color
	private hasRoad(color: Color): boolean{
		const n = this.size;
		const counts = (f: number, r: number) => {
			const top = this.board[f][r][this.board[f][r].length - 1];
			return top !== undefined && top.color === color && top.stone !== 'wall';
		};
		const reaches = (starts: [number, number][], isEnd: (f: number, r: number) => boolean) => {
			const seen = new Set<number>();
			const queue = starts.filter(([f, r]) => counts(f, r));
			queue.forEach(([f, r]) => seen.add(f * n + r));
			while(queue.length){
				const [f, r] = queue.pop()!;
				if(isEnd(f, r)){return true;}
				for(const [df, dr] of Object.values(DIRECTIONS)){
					const nf = f + df, nr = r + dr;
					if(nf >= 0 && nr >= 0 && nf < n && nr < n && !seen.has(nf * n + nr) && counts(nf, nr)){
						seen.add(nf * n + nr);
						queue.push([nf, nr]);
					}
				}
			}
			return false;
		};
		const edge = Array.from({length: n}, (_, i) => i);
		return reaches(edge.map((f) => [f, 0]), (_, r) => r === n - 1)
			|| reaches(edge.map((r) => [0, r]), (f) => f === n - 1);
	}

	private snapshot(ptn: string): Snapshot{
		return {
			board: this.board.map((file) => file.map((stack) => stack.map((p) => ({...p})))),
			reserves: {white: {...this.reserves.white}, black: {...this.reserves.black}},
			result: this.result,
			ptn
		};
	}

	private square(text: string): [number, number]{
		const file = text.toUpperCase().charCodeAt(0) - 65, rank = Number(text.slice(1)) - 1;
		if(!(file >= 0 && file < this.size && rank >= 0 && rank < this.size)){throw new IllegalMove(`${text} is not on a ${this.size}x${this.size} board`);}
		return [file, rank];
	}
}

function other(color: Color): Color{return color === 'white' ? 'black' : 'white';}
function name([file, rank]: [number, number]): string{return String.fromCharCode(97 + file) + (rank + 1);}
function letter(p: Piece): string{
	const l = p.stone === 'wall' ? 'w' : p.stone === 'cap' ? 'c' : 'p';
	return p.color === 'white' ? l.toUpperCase() : l;
}
function pieceOf(l: string): Piece{
	const stone = ({p: 'flat', w: 'wall', c: 'cap'} as const)[l.toLowerCase() as 'p' | 'w' | 'c'];
	if(!stone){throw new RangeError(`"${l}" is not a piece`);}
	return {color: l === l.toUpperCase() ? 'white' : 'black', stone};
}

// Written as the old client's calculateMoveNotation does, including its one quirk:
// a single piece leaving a taller stack keeps its count ("1a1>"), where PTN would write "a1>".
function moveNotation(from: [number, number], df: number, dr: number, drops: number[], carried: number, left: number): string{
	const dir = dr > 0 ? '+' : dr < 0 ? '-' : df > 0 ? '>' : '<';
	const count = carried === 1 && left === 0 ? '' : String(carried);
	const list = drops.length === 1 ? '' : drops.join('');
	return count + name(from) + dir + list;
}
