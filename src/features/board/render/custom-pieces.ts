// Uploaded 3D pieces: a .glb per color with objects named "flat", "wall" and "cap", any of them optional.
// Stored in IndexedDB as uploaded.
import {Box3, Group, Mesh, PMREMGenerator, ShaderChunk, Vector3, type Material, type Object3D, type Texture, type WebGLRenderer}from 'three';
import {GLTFLoader}from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {RoomEnvironment}from 'three/addons/environments/RoomEnvironment.js';
import {notify}from '../../../shared/notify.ts';
import {drawer}from '../../settings/drawer.ts';
import type {Side}from './materials.ts';

const NAMES = ['flat', 'wall', 'cap'] as const;
export type Name = typeof NAMES[number];
type Parsed = Partial<Record<Name, Object3D>>;
const MAX_BYTES = 10 * 1024 * 1024;

// Scales a model to fit a w×h×d box, base at y = 0, inside a group so its own transform is kept.
export function fitModel(model: Object3D, w: number, h: number, d: number): Group{
	model.updateMatrixWorld(true);
	const box = new Box3().setFromObject(model);
	const size = box.getSize(new Vector3());
	const scale = Math.min(w / size.x, h / size.y, d / size.z);
	// 0 too: an infinite size gives 0, and isFinite(0) is true
	if(!(scale > 0 && isFinite(scale))){throw new Error('the model has no size');}
	const center = box.getCenter(new Vector3());
	model.position.sub(new Vector3(center.x, box.min.y, center.z));
	const fitted = new Group();
	fitted.scale.setScalar(scale);
	fitted.add(model);
	return fitted;
}

// Copies of each piece's object. Throws a message fit for the player.
export async function parse(buffer: ArrayBuffer): Promise<Parsed>{
	if(buffer.byteLength > MAX_BYTES){
		throw new Error(`the file is ${(buffer.byteLength / 1048576).toFixed(1)} MB; the limit is ${MAX_BYTES / 1048576} MB`);
	}
	const gltf = await new GLTFLoader().parseAsync(buffer, '');
	gltf.scene.updateMatrixWorld(true);
	// by name, skipping the scene: Blender may name it "cap" too, and the loader renames the object "cap_1"
	const objects: Object3D[] = [];
	const nameOf = (o: Object3D): string => o.userData.name ?? o.name;
	gltf.scene.traverse((o) => {if(o !== gltf.scene && nameOf(o)){objects.push(o);}});
	const pieces: Parsed = {};
	for(const name of NAMES){
		const node = objects.find((o) => nameOf(o) === name);
		if(node){
			// keep the transforms of any parents it had in the file
			const copy = SkeletonUtils.clone(node);
			node.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
			// a trial fit (any box: only a size of zero or bones outside the object fail), so a model that can't be fitted is never saved
			fitModel(SkeletonUtils.clone(copy), 1, 1, 1);
			pieces[name] = copy;
		}
	}
	if(!NAMES.some((name) => pieces[name])){
		throw new Error(`no object named flat, wall or cap; the file has: ${objects.map(nameOf).join(', ') || 'no named objects'}`);
	}
	return pieces;
}

function store<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T>{
	return new Promise((resolve, reject) => {
		const open = indexedDB.open('playtak', 1);
		open.onupgradeneeded = () => open.result.createObjectStore('customPieces');
		open.onerror = () => reject(open.error);
		open.onsuccess = () => {
			const db = open.result;
			const tx = db.transaction('customPieces', mode);
			const request = action(tx.objectStore('customPieces'));
			tx.oncomplete = () => {db.close(); resolve(request.result);};
			tx.onerror = () => {db.close(); reject(tx.error);};
		};
	});
}

// Metal renders black without surroundings, so these materials get an environment (not scene-wide, which
// would wash out the board). A quarter strength keeps self-shadowing visible; reflections stay full.
const ENV_LIGHT = 0.25;
export const ENV_LIGHT_LINE = 'iblIrradiance += getIBLIrradiance( geometryNormal );';

export interface Slots {pieceSize: number; pieceHeight: number; capRadius: number; capHeight: number}

// the built-in piece's box, walls standing; caps top a stack, so may be twice as tall
export function slot(name: Name, s: Slots): [number, number, number]{
	return name === 'flat' ? [s.pieceSize, s.pieceHeight, s.pieceSize]
		: name === 'wall' ? [s.pieceSize, s.pieceSize, s.pieceHeight]
		: [s.capRadius * 2, s.capHeight * 2, s.capRadius * 2];
}

export class CustomPieces{
	private parsed: Record<Side, Parsed | null> = {white: null, black: null};
	private templates: Record<Side, Partial<Record<Name, Group>> | null> = {white: null, black: null};
	private envMap: Texture | null = null;

	// changed: the models changed, so every piece takes its model again
	constructor(private renderer: WebGLRenderer, private slots: () => Slots, private changed: () => void){}

	private light(material: Material): void{
		const m = material as Material & {isMeshStandardMaterial?: boolean; envMap?: Texture | null; envMapIntensity?: number};
		if(!m.isMeshStandardMaterial || m.envMap){return;}
		this.envMap ??= new PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
		m.envMap = this.envMap;
		// the board's lights light the models; the environment is only for reflections
		m.envMapIntensity = 0.5;
		m.onBeforeCompile = (shader) => {
			const lights = ShaderChunk.lights_fragment_maps.replace(ENV_LIGHT_LINE, `iblIrradiance += ${ENV_LIGHT.toFixed(2)} * getIBLIrradiance( geometryNormal );`);
			shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', lights);
		};
		m.needsUpdate = true;
	}

	// A model fitted to the built-in piece's box, in its mesh's frame.
	private template(source: Object3D, name: Name): Group{
		const s = this.slots();
		const fitted = fitModel(SkeletonUtils.clone(source), ...slot(name, s));
		const holder = new Group();
		holder.add(fitted);
		if(name === 'flat'){fitted.position.y = -s.pieceHeight / 2;}
		else if(name === 'cap'){fitted.position.y = -s.capHeight / 2;}
		else{
			// walls are flats turned -90° about x; undo that
			fitted.position.y = -s.pieceSize / 2;
			holder.rotation.x = Math.PI / 2;
		}
		holder.traverse((o) => {
			if((o as Mesh).isMesh){
				o.receiveShadow = true;
				([] as Material[]).concat((o as Mesh).material).forEach((m) => this.light(m));
			}
		});
		return holder;
	}

	// refit every color's models to the piece size
	refit(): void{
		for(const side of ['white', 'black'] as const){
			const pieces = this.parsed[side];
			this.templates[side] = pieces ? Object.fromEntries(NAMES.filter((n) => pieces[n]).map((n) => [n, this.template(pieces[n]!, n)])) : null;
		}
		this.changed();
	}

	// a piece's model, or null for built-in; with no wall model the flat stands up
	modelFor(side: Side, cap: boolean, wall: boolean): Group | null{
		const templates = this.templates[side];
		const name: Name = cap ? 'cap' : wall && templates?.wall ? 'wall' : 'flat';
		const template = templates?.[name];
		return template ? SkeletonUtils.clone(template) as Group : null;
	}

	// the saved files, as the 3D board starts
	async load(): Promise<void>{
		for(const side of ['white', 'black'] as const){
			try{
				const saved = await store<{name: string; buffer: ArrayBuffer} | undefined>('readonly', (s) => s.get(side));
				drawer.customPiecesFiles[side] = saved?.name ?? null;
				this.parsed[side] = saved ? await parse(saved.buffer) : null;
			}
			catch(e){
				notify('danger', `Could not load your custom ${side} pieces: ${(e as Error).message}`);
			}
		}
		this.refit();
	}

	async upload(side: Side, input: HTMLInputElement): Promise<void>{
		const file = input.files?.[0];
		input.value = '';
		if(!file){return;}
		try{
			const buffer = await file.arrayBuffer();
			// parse first, so a broken file is never saved
			const pieces = await parse(buffer);
			await store('readwrite', (s) => s.put({name: file.name, buffer}, side));
			this.parsed[side] = pieces;
			this.refit();
			drawer.customPiecesFiles[side] = file.name;
		}
		catch(e){
			notify('danger', `Could not use ${file.name}: ${(e as Error).message}`);
		}
	}

	async remove(side: Side): Promise<void>{
		try{
			await store('readwrite', (s) => s.delete(side));
		}
		catch(e){
			notify('danger', `Could not remove your custom ${side} pieces: ${(e as Error).message}`);
			return;
		}
		this.parsed[side] = null;
		this.refit();
		drawer.customPiecesFiles[side] = null;
	}
}
