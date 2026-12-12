// Turns clicks on the 3D board into moves; TakGame decides what each click may do. Left click: lift a
// reserve stone (again: stand it up), place it, or lift a stack and drop its pieces one by one. Right
// click: stand a stone up, or show a held stack alone.
import type {TakGame}from '../game/tak-game.ts';
import type {Entity}from './world.ts';
import {sameSquare as same, squareName, type Square}from './components.ts';
import type {AnimationSystem}from './animation-system.ts';
import type {BoardWorld}from './board-world.ts';
import {layoutSystem}from './layout-system.ts';

// what is under the mouse
export type Pick = {square: Square} | {piece: Entity} | null;

export interface Host {
	// the rules of the game shown
	game(): TakGame;
	// your turn, the latest position shown, the game not over
	canMove(): boolean;
	// a move made on the board, in the server's notation, ending on a square
	play(move: string, end: Square): void;
	// the move sound
	sound(): void;
	// resets to the game's position when there's nothing to undo by hand
	redraw(): void;
}

export class InputSystem{
	// a lifted reserve stone, plus the black flat it carries in Double Black Stack
	selected: Entity | null = null;
	private companion: Entity | null = null;
	// a moving stack: its start, then each square a piece went to
	private start: Square | null = null;
	private path: Square[] = [];
	private carried: Entity[] = [];
	// placed on mouse-up, so a drag that turns the view places nothing
	private pending: {sq: Square; piece: Entity; wasSelected: boolean} | null = null;
	// so the click that lifted a stone doesn't also cancel it
	private handled = false;
	// the square a click would act on, lit in the color of the player to move
	hover: Square | null = null;
	// the square whose stack a right click shows alone
	alone: Square | null = null;

	constructor(private world: BoardWorld, private animation: AnimationSystem, private host: Host){}

	private get game(){return this.host.game();}
	// the first two plies place the other player's color
	private get whiteStone(){return this.game.ply === 0 ? false : this.game.ply === 1 ? true : this.game.ply % 2 === 0;}
	private placeMove(sq: Square, e: Entity): string{
		const cap = this.world.get(e, 'piece')!.cap;
		return 'P ' + squareName(sq).toUpperCase() + (cap ? ' C' : this.world.isWall(e) ? ' W' : '');
	}

	// legal if the move so far, with every carried piece dropped on sq, is legal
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
		drops[drops.length - 1] += this.world.hand().length - 1;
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
			const p = this.world.get(pick.piece, 'piece')!;
			if(!this.host.canMove() || !this.game.canPlace('wall') || p.cap || (p.color === 'white') !== this.whiteStone){return;}
			const e = this.world.fromReserve(this.whiteStone, false);
			if(e === null){return;}
			this.world.set(e, 'lifted', true);
			this.world.setWall(e, true);
			layoutSystem(this.world);
			this.selected = e;
			this.animation.add([e], 'move', 150);
			this.animation.play();
		}
		else if(pick){
			this.alone = pick.square;
			const {world} = this;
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
		for(const e of this.world.query('hidden')){this.world.remove(e, 'hidden');}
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
				const piece = this.world.fromReserve(this.whiteStone, false);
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
		const p = this.world.get(e, 'piece')!;
		let piece: Entity | null = null;
		// the other player's stone first; no capstone yet
		if(this.game.ply < 2){
			if(!p.cap){piece = this.world.swappedFirst(this.game.ply % 2 === 0);}
		}
		else if((p.color === 'white') === this.whiteStone){
			piece = this.world.fromReserve(p.color === 'white', p.cap);
		}
		if(piece !== null){
			this.select(piece);
			this.handled = true;
		}
	}

	private select(e: Entity): void{
		const companion = this.world.companion(this.game.ply);
		const movers = companion !== null && companion !== e ? [e, companion] : [e];
		for(const m of movers){this.world.set(m, 'lifted', true);}
		layoutSystem(this.world);
		this.selected = e;
		this.companion = movers[1] ?? null;
		this.animation.add(movers, 'move', 100);
		this.animation.play();
	}

	// stands a stone up, or lays it flat
	private rotate(e: Entity): void{
		if(this.world.get(e, 'piece')!.cap){return;}
		if(this.animation.playing){this.animation.stop();}
		this.world.setWall(e, !this.world.isWall(e));
		layoutSystem(this.world);
		this.animation.add([e], 'move', 150);
		this.animation.play();
	}

	private placeOn(sq: Square, piece: Entity): void{
		const companion = this.companion ?? this.world.companion(this.game.ply);
		const movers = companion !== null ? [piece, companion] : [piece];
		const move = this.placeMove(sq, piece);
		this.world.push(sq, piece);
		if(companion !== null){this.world.push(sq, companion);}
		this.companion = null;
		layoutSystem(this.world);
		this.animation.add(movers, 'jump', 300);
		this.animation.play(() => this.host.sound());
		this.host.play(move, sq);
	}

	// at most the board's width
	private lift(sq: Square): void{
		this.carried = this.world.stack(sq).slice(-this.world.setup.size);
		this.carried.forEach((e, order) => {
			this.world.remove(e, 'on');
			this.world.set(e, 'hand', {...sq, order});
		});
		this.start = sq;
		this.path = [sq];
		layoutSystem(this.world);
		this.animation.add(this.carried, 'move', 100);
		this.animation.play();
	}

	// drops the bottom carried piece on sq, and carries the rest there
	private drop(sq: Square): void{
		if(this.animation.playing){this.animation.stop();}
		const [piece, ...rest] = this.world.hand();
		const sameSquare = same(sq, this.path.at(-1)!);
		const wall = this.world.push(sq, piece);
		rest.forEach((e, order) => this.world.set(e, 'hand', {...sq, order}));
		layoutSystem(this.world);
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

	// the move once every piece is down, unless all went back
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
		if(selected !== null && this.world.inReserve(selected)){
			const movers = this.companion !== null ? [selected, this.companion] : [selected];
			for(const m of movers){this.world.remove(m, 'lifted');}
			this.world.setWall(selected, false);
			layoutSystem(this.world);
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
				this.world.remove(e, 'on');
				this.world.remove(e, 'hand');
			}
			for(const e of this.carried){this.world.push(start, e);}
			layoutSystem(this.world);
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
