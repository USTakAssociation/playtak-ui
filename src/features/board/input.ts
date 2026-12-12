// The input system: turns clicks on the 3D board into moves, as board.js did. Pointer events come in
// (what is under the mouse); changes to the pieces' components and finished moves go out. What it keeps
// itself belongs to the click in progress, not to any piece. A left click on a reserve
// stone lifts it and a second one stands it up; a click on a square places a stone or lifts a stack,
// and further clicks drop the carried pieces one at a time. A right click stands up a stone, or shows
// a stack alone while held. The rules (TakGame) decide what each click may do.
import type {TakGame}from '../game/tak-game.ts';
import type {Entity}from './world.ts';
import type {Square}from './layout.ts';
import type {AnimationSystem}from './animation.ts';
import {squareName, type BoardModel}from './model.ts';

// what is under the mouse
export type Pick = {square: Square} | {piece: Entity} | null;

export interface Host {
	// the rules of the game shown
	game(): TakGame;
	// the player may move now: their turn, the latest position shown, and the game not over
	canMove(): boolean;
	// a move made on the board, in the server's notation, ending on a square
	play(move: string, end: Square): void;
	// the move sound
	sound(): void;
	// put everything back as the game stands, when there is nothing to undo by hand
	redraw(): void;
}

const same = (a: Square | null, b: Square | null) => a !== null && b !== null && a.file === b.file && a.rank === b.rank;

export class InputSystem{
	// a reserve stone picked up to place, and in Double Black Stack the black flat that goes with it
	selected: Entity | null = null;
	private companion: Entity | null = null;
	// a stack being moved: where it started and each square a piece went to, the start first
	private start: Square | null = null;
	private path: Square[] = [];
	private carried: Entity[] = [];
	// a placement waits for the mouse to come up, so a drag that turns the view places nothing
	private pending: {sq: Square; piece: Entity; wasSelected: boolean} | null = null;
	// a click that lifted or stood up a stone does not also cancel it on the way up
	private handled = false;
	// the square a click would act on, lit in the colour of the player to move
	hover: Square | null = null;
	// the square whose stack a right click shows alone
	alone: Square | null = null;

	constructor(private model: BoardModel, private animation: AnimationSystem, private host: Host){}

	private get game(){return this.host.game();}
	// the colour of the stone the player to move places: in the first two plies, the other player's
	private get whiteStone(){return this.game.ply === 0 ? false : this.game.ply === 1 ? true : this.game.ply % 2 === 0;}
	private placeMove(sq: Square, e: Entity): string{
		const cap = this.model.world.get(e, 'piece')!.cap;
		return 'P ' + squareName(sq).toUpperCase() + (cap ? ' C' : this.model.isWall(e) ? ' W' : '');
	}

	// a drop on sq is allowed when the move so far, with every carried piece dropped there too, is legal
	canDrop(sq: Square): boolean{
		const start = this.start!;
		const path = this.path.slice(1).filter((s) => !same(s, start));
		if(same(sq, start)){return path.length === 0;}
		path.push(sq);
		const drops: number[] = [];
		path.forEach((s, i) => {
			if(i > 0 && same(s, path[i - 1])){drops[drops.length - 1]++;}
			else{drops.push(1);}
		});
		drops[drops.length - 1] += this.model.hand().length - 1;
		return this.game.isLegal(`M ${squareName(start).toUpperCase()} ${squareName(sq).toUpperCase()} ${drops.join(' ')}`);
	}

	leftDown(pick: Pick): void{
		this.showAll();
		this.handled = false;
		if(!this.host.canMove()){return;}
		if(pick && 'square' in pick){this.clickSquare(pick.square);}
		else if(pick){this.clickPiece(pick.piece);}
	}

	leftUp(pick: Pick, wasClick: boolean): void{
		const pending = this.pending;
		this.pending = null;
		if(pending){
			if(wasClick && this.host.canMove()){this.placeOn(pending.sq, pending.piece);}
			else if(pending.wasSelected){this.selected = pending.piece;}
		}
		// a click beside the board puts back what was picked up
		if(wasClick && !this.handled && pick === null && (this.selected !== null || this.start !== null)){this.cancel();}
	}

	rightDown(pick: Pick): void{
		if(this.selected !== null && this.game.canPlace('wall')){
			this.rotate(this.selected);
		}
		else if(this.start !== null){
			this.cancel();
		}
		else if(pick && 'piece' in pick){
			// a stone of the player to move, picked up already standing
			const p = this.model.world.get(pick.piece, 'piece')!;
			if(!this.host.canMove() || !this.game.canPlace('wall') || p.cap || (p.color === 'white') !== this.whiteStone){return;}
			const e = this.model.fromReserve(this.whiteStone, false);
			if(e === null){return;}
			this.model.world.set(e, 'lifted', true);
			this.model.setWall(e, true);
			this.model.layout();
			this.selected = e;
			this.animation.add([e], 'move', 150);
			this.animation.play();
		}
		else if(pick){
			this.alone = pick.square;
			const {world} = this.model;
			for(const e of world.query('on')){
				if(!same(world.get(e, 'on')!, pick.square)){world.set(e, 'hidden', true);}
			}
		}
	}

	rightUp(): void{
		this.showAll();
	}

	private showAll(): void{
		this.alone = null;
		for(const e of this.model.world.query('hidden')){this.model.world.remove(e, 'hidden');}
	}

	mouseMove(pick: Pick): void{
		const sq = pick && 'square' in pick ? pick.square : null;
		let lit = false;
		if(sq && this.start !== null){lit = this.canDrop(sq);}
		else if(sq && this.selected !== null){lit = this.game.isLegal(this.placeMove(sq, this.selected));}
		else if(sq && this.host.canMove()){
			const name = squareName(sq).toUpperCase();
			lit = this.game.isLegal('P ' + name) || this.game.canPickUp(name);
		}
		this.hover = lit ? sq : null;
	}

	private clickSquare(sq: Square): void{
		if(this.selected !== null){
			if(this.game.isLegal(this.placeMove(sq, this.selected))){
				this.pending = {sq, piece: this.selected, wasSelected: true};
				this.selected = null;
			}
		}
		else if(this.start !== null){
			if(this.canDrop(sq)){this.drop(sq);}
		}
		else{
			const name = squareName(sq).toUpperCase();
			if(this.game.isLegal('P ' + name)){
				const piece = this.model.fromReserve(this.whiteStone, false);
				if(piece !== null){this.pending = {sq, piece, wasSelected: false};}
			}
			else if(this.game.canPickUp(name)){
				this.lift(sq);
			}
		}
	}

	private clickPiece(e: Entity): void{
		if(this.selected !== null){
			if(this.selected === e && this.game.canPlace('wall')){
				this.rotate(e);
				this.handled = true;
			}
			else{this.cancel();}
			return;
		}
		if(this.start !== null){
			this.cancel();
			return;
		}
		const p = this.model.world.get(e, 'piece')!;
		let piece: Entity | null = null;
		// the first stone is the other player's, waiting on this side; no capstone yet
		if(this.game.ply < 2){
			if(!p.cap){piece = this.model.swappedFirst(this.game.ply % 2 === 0);}
		}
		else if((p.color === 'white') === this.whiteStone){
			piece = this.model.fromReserve(p.color === 'white', p.cap);
		}
		if(piece !== null){
			this.select(piece);
			this.handled = true;
		}
	}

	private select(e: Entity): void{
		const companion = this.model.companion(this.game.ply);
		const movers = companion !== null && companion !== e ? [e, companion] : [e];
		for(const m of movers){this.model.world.set(m, 'lifted', true);}
		this.model.layout();
		this.selected = e;
		this.companion = movers[1] ?? null;
		this.animation.add(movers, 'move', 100);
		this.animation.play();
	}

	// stands a stone up, or lays it flat
	private rotate(e: Entity): void{
		if(this.model.world.get(e, 'piece')!.cap){return;}
		if(this.animation.playing){this.animation.stop();}
		this.model.setWall(e, !this.model.isWall(e));
		this.model.layout();
		this.animation.add([e], 'move', 150);
		this.animation.play();
	}

	private placeOn(sq: Square, piece: Entity): void{
		const companion = this.companion ?? this.model.companion(this.game.ply);
		const movers = companion !== null ? [piece, companion] : [piece];
		const move = this.placeMove(sq, piece);
		this.model.push(sq, piece);
		if(companion !== null){this.model.push(sq, companion);}
		this.companion = null;
		this.model.layout();
		this.animation.add(movers, 'jump', 300);
		this.animation.play(() => this.host.sound());
		this.host.play(move, sq);
	}

	// lifts as much of the stack as a player may carry: as many pieces as the board is wide
	private lift(sq: Square): void{
		this.carried = this.model.stack(sq).slice(-this.model.setup.size);
		this.carried.forEach((e, order) => {
			this.model.world.remove(e, 'on');
			this.model.world.set(e, 'hand', {...sq, order});
		});
		this.start = sq;
		this.path = [sq];
		this.model.layout();
		this.animation.add(this.carried, 'move', 100);
		this.animation.play();
	}

	// drops the bottom carried piece on sq, and carries the rest there
	private drop(sq: Square): void{
		if(this.animation.playing){this.animation.stop();}
		const [piece, ...rest] = this.model.hand();
		const sameSquare = same(sq, this.path.at(-1)!);
		const wall = this.model.push(sq, piece);
		rest.forEach((e, order) => this.model.world.set(e, 'hand', {...sq, order}));
		this.model.layout();
		this.path.push(sq);
		if(rest.length){
			this.animation.add([piece, ...rest], 'move', 100);
			this.animation.play();
			return;
		}
		const movers = wall !== null ? [piece, wall] : [piece];
		this.animation.add(movers, sameSquare ? 'move' : 'jump', sameSquare ? 100 : 200);
		const back = same(sq, this.start);
		this.animation.play(back ? undefined : () => this.host.sound());
		this.finishMove(sq);
	}

	// a stack's move once every piece is down, unless they all went back where they started
	private finishMove(end: Square): void{
		const start = this.start!;
		const drops: number[] = [];
		let prev: Square | null = null;
		for(const s of this.path){
			if(same(s, start)){continue;}
			if(same(s, prev)){drops[drops.length - 1]++;}
			else{
				prev = s;
				drops.push(1);
			}
		}
		this.start = null;
		this.path = [];
		this.carried = [];
		this.hover = null;
		if(!same(start, end)){this.host.play(`M ${squareName(start).toUpperCase()} ${squareName(end).toUpperCase()} ${drops.join(' ')}`, end);}
	}

	// puts back what was picked up
	cancel(): void{
		const selected = this.selected;
		if(selected !== null && this.model.inReserve(selected)){
			const movers = this.companion !== null ? [selected, this.companion] : [selected];
			for(const m of movers){this.model.world.remove(m, 'lifted');}
			this.model.setWall(selected, false);
			this.model.layout();
			this.animation.add(movers, 'move', 100);
			this.animation.play();
			this.selected = null;
			this.companion = null;
			return;
		}
		if(this.start !== null){
			const start = this.start;
			const sameSquare = same(start, this.path.at(-1)!);
			// the carried pieces in their order, those dropped on the way first
			for(const e of this.carried){
				this.model.world.remove(e, 'on');
				this.model.world.remove(e, 'hand');
			}
			for(const e of this.carried){this.model.push(start, e);}
			this.model.layout();
			this.animation.add(this.carried, sameSquare ? 'move' : 'jump', sameSquare ? 100 : 200);
			this.animation.play();
			this.start = null;
			this.path = [];
			this.carried = [];
			this.hover = null;
			return;
		}
		this.host.redraw();
	}

	// forget what was picked up, as when another position is shown
	clear(): void{
		this.selected = null;
		this.companion = null;
		this.start = null;
		this.path = [];
		this.carried = [];
		this.pending = null;
		this.hover = null;
		this.showAll();
	}
}
