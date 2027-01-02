// The board's world: resources, piece entities, and commands (place, move, show a position). Each command
// re-runs the layout system; the caller animates what moved.
import {World, type Entity}from './world.ts';
import type {Components, Square}from './components.ts';
import type {Dimensions, Setup}from './resources.ts';
import {layoutSystem}from './layout-system.ts';

export class BoardWorld extends World<Components>{
	constructor(public setup: Setup, public dims: Dimensions){
		super();
		this.spawnPieces();
		layoutSystem(this);
	}

	// Reserves: flats in columns of ten, highest numbered first. Each player's first stone is the other's color,
	// so it waits on the other side. In Double Black Stack a second black flat waits on top, and the white flat
	// on black's reserves drops into its gap.
	private spawnPieces(): void{
		const {flats, caps, opening} = this.setup;
		const first = flats - 1;
		const dbs = opening === 'double black stack';
		for(let num = 0; num < flats; num++){
			for(const color of ['white', 'black'] as const){
				let column = Math.floor(num / 10), level = num % 10, swapped = num === first;
				if(dbs && color === 'black' && num === first - 1){
					swapped = true;
					column = Math.floor(first / 10);
					level = first % 10 + 1;
				}
				if(dbs && color === 'white' && num === first && first % 10 > 0){level = first % 10 - 1;}
				this.spawn({piece: {color, cap: false, num}, home: {white: (color === 'white') !== swapped, column, level}});
			}
		}
		for(let num = 0; num < caps; num++){
			for(const color of ['white', 'black'] as const){
				this.spawn({piece: {color, cap: true, num}, home: {white: color === 'white', column: num, level: 0}});
			}
		}
	}

	// queries

	pieces(): Entity[]{
		return this.query('piece');
	}

	// a square's stack, bottom first
	stack({file, rank}: Square): Entity[]{
		return this.query('on').filter((e) => {
			const on = this.get(e, 'on')!;
			return on.file === file && on.rank === rank;
		}).sort((a, b) => this.get(a, 'on')!.level - this.get(b, 'on')!.level);
	}

	// the stones carried, bottom first
	hand(): Entity[]{
		return this.query('hand').sort((a, b) => this.get(a, 'hand')!.order - this.get(b, 'hand')!.order);
	}

	inReserve(e: Entity): boolean{
		return !this.has(e, 'on') && !this.has(e, 'hand');
	}

	isWall(e: Entity): boolean{
		return this.has(e, 'wall');
	}

	// the reserve stone a player hands out next: the highest numbered left
	fromReserve(white: boolean, cap: boolean): Entity | null{
		const left = this.pieces().filter((e) => {
			const p = this.get(e, 'piece')!;
			return this.inReserve(e) && p.cap === cap && (p.color === 'white') === white;
		});
		return left.at(-1) ?? null;
	}

	// a player's first stone: the other color's, from their side
	swappedFirst(whitePlayer: boolean): Entity | null{
		return this.pieces().find((e) => {
			const p = this.get(e, 'piece')!;
			return this.inReserve(e) && !p.cap && p.num === this.setup.flats - 1 && (p.color === 'white') !== whitePlayer;
		}) ?? null;
	}

	// Double Black Stack: the second black flat of white's first move
	companion(ply: number): Entity | null{
		if(this.setup.opening !== 'double black stack' || ply !== 0){return null;}
		return this.pieces().find((e) => {
			const p = this.get(e, 'piece')!;
			return this.inReserve(e) && !p.cap && p.color === 'black' && p.num === this.setup.flats - 2;
		}) ?? null;
	}

	// commands

	setWall(e: Entity, wall: boolean): void{
		if(wall){this.set(e, 'wall', true);}
		else{this.remove(e, 'wall');}
	}

	// puts a piece on a stack; a cap flattens a wall, which is returned
	push(sq: Square, e: Entity): Entity | null{
		const stack = this.stack(sq);
		const top = stack.at(-1);
		let flattened: Entity | null = null;
		if(top !== undefined && this.isWall(top) && this.get(e, 'piece')!.cap){
			this.setWall(top, false);
			flattened = top;
		}
		this.remove(e, 'hand');
		this.remove(e, 'lifted');
		this.set(e, 'on', {...sq, level: stack.length});
		return flattened;
	}

	// a reserve stone onto a square; returns the pieces that moved
	place(sq: Square, white: boolean, stone: 'flat' | 'wall' | 'cap', ply: number): Entity[]{
		const e = this.fromReserve(white, stone === 'cap');
		if(e === null){return [];}
		const companion = this.companion(ply);
		this.setWall(e, stone === 'wall');
		this.push(sq, e);
		if(companion !== null){this.push(sq, companion);}
		layoutSystem(this);
		return companion === null ? [e] : [e, companion];
	}

	// moves a stack as "M A1 A3 1 1" says; returns what moved and any flattened wall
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
		layoutSystem(this);
		return [...moved, ...flattened];
	}

	// every piece home, flat, nothing carried, lifted or hidden
	reset(): void{
		for(const e of this.pieces()){
			for(const k of ['on', 'hand', 'lifted', 'wall', 'hidden'] as const){this.remove(e, k);}
		}
	}

	// shows a position as TakGame.position() writes it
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
		layoutSystem(this);
	}
}
