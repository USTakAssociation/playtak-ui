// Uploaded 3D pieces: a glTF binary (.glb) file per color holding objects named "flat", "wall" and "cap".
// Any of them may be missing; that piece keeps the built-in look. Files are kept in IndexedDB as they are.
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

// Scale a model uniformly to fit a w×h×d box, centred on its footprint with its base at y = 0.
// The model is wrapped in a group so its own transform is kept.
export function fitModel(model: Object3D, w: number, h: number, d: number): Group{
	model.updateMatrixWorld(true);
	const box = new Box3().setFromObject(model);
	const size = box.getSize(new Vector3());
	const scale = Math.min(w / size.x, h / size.y, d / size.z);
	if(!isFinite(scale)){throw new Error('the model has no size');}
	const center = box.getCenter(new Vector3());
	model.position.sub(new Vector3(center.x, box.min.y, center.z));
	const fitted = new Group();
	fitted.scale.setScalar(scale);
	fitted.add(model);
	return fitted;
}

// Each piece a standalone copy of its object in the file. Throws with a message fit to show the player.
export async function parse(buffer: ArrayBuffer): Promise<Parsed>{
	if(buffer.byteLength > MAX_BYTES){
		throw new Error(`the file is ${(buffer.byteLength / 1048576).toFixed(1)} MB; the limit is ${MAX_BYTES / 1048576} MB`);
	}
	const gltf = await new GLTFLoader().parseAsync(buffer, '');
	gltf.scene.updateMatrixWorld(true);
	// Objects by their name in the file, not counting the scene: Blender may name the scene "cap" too,
	// and the loader then renames the cap object "cap_1" to keep names unique.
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

// glTF materials are physically based: metal shows its surroundings and renders black without any.
// The environment goes on these materials only: scene.environment would also light the board's Lambert materials
// from every side, washing out their shading and shadows. Its all-round light is not blocked by anything, so at
// full strength it lifts the models' shadows on themselves until they barely show: they get a quarter of it,
// chosen by eye on a model with overhangs, and its full reflections.
const ENV_LIGHT = 0.25;
export const ENV_LIGHT_LINE = 'iblIrradiance += getIBLIrradiance( geometryNormal );';

export interface Slots {pieceSize: number; pieceHeight: number; capRadius: number; capHeight: number}

// the box a model is fitted to: the built-in piece's, walls standing; capstones are always on top of a stack, so they may stand twice as tall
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
		// the board's own lights already light these models; the environment only needs to give metal something to reflect
		m.envMapIntensity = 0.5;
		m.onBeforeCompile = (shader) => {
			const lights = ShaderChunk.lights_fragment_maps.replace(ENV_LIGHT_LINE, `iblIrradiance += ${ENV_LIGHT.toFixed(2)} * getIBLIrradiance( geometryNormal );`);
			shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', lights);
		};
		m.needsUpdate = true;
	}

	// A model fitted to the built-in piece's box and placed in its mesh's frame, which is centred on the origin.
	private template(source: Object3D, name: Name): Group{
		const s = this.slots();
		const fitted = fitModel(SkeletonUtils.clone(source), ...slot(name, s));
		const holder = new Group();
		holder.add(fitted);
		if(name === 'flat'){fitted.position.y = -s.pieceHeight / 2;}
		else if(name === 'cap'){fitted.position.y = -s.capHeight / 2;}
		else{
			// a wall piece is a flat turned -90° about x to stand it up; undo that turn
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

	// the model a piece shows, or null for the built-in mesh; without a wall model, the flat model is stood up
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
