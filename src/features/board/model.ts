// The 3D board's pieces, as entities: where each one is (reserve, square or carried) and what happens to
// them when a stone is placed, a stack moved, or a position shown. Drawing is elsewhere; after every change
// the pieces' targets are laid out again, and the caller animates the pieces that should move.
import type {Color, Opening}from '../game/tak-game.ts';
import {World, type Entity}from './world.ts';
import {layout, stackAt, hand, type BoardWorld, type Components, type Dimensions, type Square}from './layout.ts';

export interface Setup {size: number; flats: number; caps: number; opening: Opening}

export const squareName = ({file, rank}: Square) => String.fromCharCode(97 + file) + (rank + 1);
export const parseSquare = (name: string): Square => ({file: name.toLowerCase().charCodeAt(0) - 97, rank: Number(name.slice(1)) - 1});

// Reserve slots as board.js laid them out: flats in columns of ten, the highest numbered handed out first.
// The first stone each player plays is the other's colour, so it waits on the other side. In Double Black
// Stack white's first move is two black flats, so a second black flat waits on top of the first, and the
// white flat that sat on black's reserves drops into the gap it leaves.
export function spawnPieces(w: BoardWorld, {flats, caps, opening}: Setup): void{
	const first = flats - 1;
	const dbs = opening === 'double black stack';
	for(let num = 0; num < flats; num++){
		for(const color of ['white', 'black'] as Color[]){
			let column = Math.floor(num / 10), level = num % 10, swapped = num === first;
			if(dbs && color === 'black' && num === first - 1){
				swapped = true;
				column = Math.floor(first / 10);
				level = first % 10 + 1;
			}
			if(dbs && color === 'white' && num === first && first % 10 > 0){level = first % 10 - 1;}
			w.spawn({piece: {color, cap: false, num}, home: {white: (color === 'white') !== swapped, column, level}});
		}
	}
	for(let num = 0; num < caps; num++){
		for(const color of ['white', 'black'] as Color[]){
			w.spawn({piece: {color, cap: true, num}, home: {white: color === 'white', column: num, level: 0}});
		}
	}
}

export class BoardModel{
	world: BoardWorld = new World<Components>();

	constructor(public setup: Setup, public dims: Dimensions){
		spawnPieces(this.world, setup);
		this.layout();
	}

	layout(): void{
		layout(this.world, this.dims);
	}

	pieces(): Entity[]{
		return this.world.query('piece');
	}

	stack(sq: Square): Entity[]{
		return stackAt(this.world, sq);
	}

	hand(): Entity[]{
		return hand(this.world);
	}

	inReserve(e: Entity): boolean{
		return !this.world.has(e, 'on') && !this.world.has(e, 'hand');
	}

	// the reserve stone a player hands out next: the highest numbered left
	fromReserve(white: boolean, cap: boolean): Entity | null{
		const left = this.pieces().filter((e) => {
			const p = this.world.get(e, 'piece')!;
			return this.inReserve(e) && p.cap === cap && (p.color === 'white') === white;
		});
		return left.at(-1) ?? null;
	}

	// the first stone a player places: the other colour's, waiting on their side
	swappedFirst(whitePlayer: boolean): Entity | null{
		return this.pieces().find((e) => {
			const p = this.world.get(e, 'piece')!;
			return this.inReserve(e) && !p.cap && p.num === this.setup.flats - 1 && (p.color === 'white') !== whitePlayer;
		}) ?? null;
	}

	// Double Black Stack: the second black flat that goes down with white's first stone
	companion(ply: number): Entity | null{
		if(this.setup.opening !== 'double black stack' || ply !== 0){return null;}
		return this.pieces().find((e) => {
			const p = this.world.get(e, 'piece')!;
			return this.inReserve(e) && !p.cap && p.color === 'black' && p.num === this.setup.flats - 2;
		}) ?? null;
	}

	isWall(e: Entity): boolean{
		return this.world.has(e, 'wall');
	}

	setWall(e: Entity, wall: boolean): void{
		if(wall){this.world.set(e, 'wall', true);}
		else{this.world.remove(e, 'wall');}
	}

	// puts a piece on top of a square's stack; a cap flattens a wall there, which is returned
	push(sq: Square, e: Entity): Entity | null{
		const stack = this.stack(sq);
		const top = stack.at(-1);
		let flattened: Entity | null = null;
		if(top !== undefined && this.isWall(top) && this.world.get(e, 'piece')!.cap){
			this.setWall(top, false);
			flattened = top;
		}
		this.world.remove(e, 'hand');
		this.world.remove(e, 'lifted');
		this.world.set(e, 'on', {...sq, level: stack.length});
		return flattened;
	}

	// a stone from the reserve onto a square, as the server or a PTN plays it; returns the pieces that moved
	place(sq: Square, white: boolean, stone: 'flat' | 'wall' | 'cap', ply: number): Entity[]{
		const e = this.fromReserve(white, stone === 'cap');
		if(e === null){return [];}
		const companion = this.companion(ply);
		this.setWall(e, stone === 'wall');
		this.push(sq, e);
		if(companion !== null){this.push(sq, companion);}
		this.layout();
		return companion === null ? [e] : [e, companion];
	}

	// a stack moved as "M A1 A3 1 1" says; returns the pieces that moved, and any wall a cap flattened
	move(from: Square, to: Square, drops: number[]): Entity[]{
		const df = Math.sign(to.file - from.file), dr = Math.sign(to.rank - from.rank);
		const carried = this.stack(from).slice(-drops.reduce((a, b) => a + b, 0));
		const moved: Entity[] = [], flattened: Entity[] = [];
		drops.forEach((n, i) => {
			const sq = {file: from.file + (i + 1) * df, rank: from.rank + (i + 1) * dr};
			for(let j = 0; j < n; j++){
				const e = carried.shift()!;
				const wall = this.push(sq, e);
				if(wall !== null){flattened.push(wall);}
				moved.push(e);
			}
		});
		this.layout();
		return [...moved, ...flattened];
	}

	// every piece home, flat, nothing carried or lifted
	reset(): void{
		for(const e of this.pieces()){
			for(const k of ['on', 'hand', 'lifted', 'wall', 'hidden'] as const){this.world.remove(e, k);}
		}
	}

	// Shows a position, as TakGame.position() writes it: square by square, file by file, each stack bottom first
	show(position: string[]): void{
		this.reset();
		position.forEach((stack, i) => {
			const sq = {file: Math.floor(i / this.setup.size), rank: i % this.setup.size};
			for(const l of stack){
				const e = this.fromReserve(l === l.toUpperCase(), l.toLowerCase() === 'c');
				if(e === null){continue;}
				this.setWall(e, l.toLowerCase() === 'w');
				this.push(sq, e);
			}
		});
		this.layout();
	}
}
