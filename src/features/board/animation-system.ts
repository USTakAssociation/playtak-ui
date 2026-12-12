// The animation system: moves pieces' drawn pose towards their target, a frame at a time, as board.js did: a frame
// slides ("move") or hops ("jump") its pieces, and frames play one after another. A frame starts from
// wherever its pieces are drawn when it begins, so quick clicks chain instead of snapping. Pieces in no
// frame are drawn at their target.
import type {Entity}from './world.ts';
import type {Pose}from './components.ts';
import type {BoardWorld}from './board-world.ts';

export type Motion = 'move' | 'jump';
// the move sound plays this long before the last frame ends
export const SOUND_LEAD = 100;

interface Frame {
	entities: Entity[];
	to: Pose[];
	motion: Motion;
	duration: number;
	from?: Pose[];
	start?: number;
}

const clone = (p: Pose): Pose => ({position: p.position.clone(), quaternion: p.quaternion.clone()});

export class AnimationSystem{
	enabled = true;
	// 2 plays twice as fast
	speed = 1;
	private queue: Frame[] = [];
	private current: Frame | null = null;
	private onDone: (() => void) | null = null;
	private waiting: (() => void)[] = [];

	constructor(private world: BoardWorld){}

	get playing(): boolean{
		return this.enabled && (this.current !== null || this.queue.length > 0);
	}

	// queue a frame taking these pieces to their targets as they are now
	add(entities: Entity[], motion: Motion, duration: number): void{
		const speed = this.speed > 0 ? this.speed : 1;
		this.queue.push({entities: [...entities], to: entities.map((e) => clone(this.world.get(e, 'target')!)), motion, duration: duration / speed});
	}

	// done (the move sound) runs near the end of the last frame; when something is already playing,
	// right away, as board.js did
	play(done?: () => void): void{
		if(!this.enabled){
			this.finish();
			done?.();
			return;
		}
		if(this.current || !this.queue.length){
			done?.();
			return;
		}
		this.onDone = done ?? null;
	}

	// call back once nothing is playing
	whenIdle(callback: () => void): void{
		if(this.playing){this.waiting.push(callback);}
		else{callback();}
	}

	// drop the callbacks waiting, as for a new game
	forget(): void{
		this.waiting = [];
	}

	// jump every piece to its target
	stop(): void{
		this.onDone = null;
		this.finish();
	}

	private finish(): void{
		this.queue = [];
		this.current = null;
		this.snap(new Set());
		const waiting = this.waiting;
		this.waiting = [];
		waiting.forEach((cb) => cb());
	}

	// Runs every frame, so poses are written in place: new objects for every piece each frame make a
	// phone's garbage collector pause mid-move.
	private snap(moving: Set<Entity>): void{
		for(const e of this.world.query('target')){
			if(!moving.has(e)){this.setPose(e, this.world.get(e, 'target')!);}
		}
	}

	private setPose(e: Entity, to: Pose): Pose{
		const pose = this.world.get(e, 'pose');
		if(!pose){
			const fresh = clone(to);
			this.world.set(e, 'pose', fresh);
			return fresh;
		}
		pose.position.copy(to.position);
		pose.quaternion.copy(to.quaternion);
		return pose;
	}

	// once a frame: now in ms, as requestAnimationFrame gives it
	update(now: number): void{
		if(!this.enabled && this.queue.length){this.finish();}
		if(!this.current && this.queue.length){this.begin(this.queue.shift()!, now);}
		const frame = this.current;
		if(frame){this.step(frame, now);}
		const moving = new Set([frame, ...this.queue].flatMap((f) => f?.entities ?? []));
		this.snap(moving);
		if(!this.current && !this.queue.length && (this.onDone || this.waiting.length)){
			const done = this.onDone;
			this.onDone = null;
			done?.();
			if(!this.queue.length){this.finish();}
		}
	}

	private begin(frame: Frame, now: number): void{
		frame.from = frame.entities.map((e) => clone(this.world.get(e, 'pose') ?? this.world.get(e, 'target')!));
		frame.start = now;
		// a hop takes longer the further it goes
		if(frame.motion === 'jump'){
			const distance = frame.from[0].position.distanceTo(frame.to[0].position);
			frame.duration = Math.max(frame.duration, frame.duration * distance * 0.003);
		}
		this.current = frame;
	}

	private step(frame: Frame, now: number): void{
		const elapsed = now - frame.start!;
		const t = frame.duration > 0 ? Math.min(elapsed / frame.duration, 1) : 1;
		if(!this.queue.length && this.onDone && elapsed >= frame.duration - SOUND_LEAD){
			const done = this.onDone;
			this.onDone = null;
			done();
		}
		frame.entities.forEach((e, i) => {
			const from = frame.from![i], to = frame.to[i];
			const pose = this.setPose(e, from);
			pose.quaternion.slerpQuaternions(from.quaternion, to.quaternion, t);
			pose.position.lerpVectors(from.position, to.position, t);
			if(frame.motion === 'jump'){
				const across = Math.hypot(to.position.x - from.position.x, to.position.z - from.position.z);
				pose.position.y += (40 + across * 0.33) * 4 * t * (1 - t);
			}
		});
		if(t >= 1){this.current = null;}
	}
}
