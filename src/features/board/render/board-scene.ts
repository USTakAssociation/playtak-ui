// The 3D board's scene, as board.js drew it: the table, the lights and their shadows, the squares, border,
// letters and overlay, and the rings that light a square. The pieces come from the board's world: the
// render system gives each piece entity a mesh and draws it at its pose.
import {
	AmbientLight, BoxGeometry, CanvasTexture, Color as ThreeColor, DirectionalLight, HemisphereLight, LinearFilter, ClampToEdgeWrapping,
	Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFShadowMap, PlaneGeometry, PointLight, Raycaster, Scene, ShadowMaterial, TextureLoader,
	TorusGeometry, Vector2, Vector3, WebGLRenderer, type BufferGeometry, type Material, type Object3D, type OrthographicCamera, type PerspectiveCamera, type ToneMapping
}from 'three';
import * as THREE from 'three';
import {FontLoader, type Font}from 'three/addons/loaders/FontLoader.js';
import {TextGeometry}from 'three/addons/geometries/TextGeometry.js';
import type {Entity}from '../world.ts';
import type {BoardWorld}from '../board-world.ts';
import type {Square}from '../components.ts';
import {capHeight, capRadius}from '../resources.ts';
import {halfBoard, squareCentre}from '../layout-system.ts';
import type {Pick}from '../input-system.ts';
import type {Settings}from '../../settings/schema.ts';
import {boardDefaults, overlaysMap}from '../../settings/styles.ts';
import {Materials, srgb, type Side}from './materials.ts';
import {CustomPieces}from './custom-pieces.ts';
import {burredBox, capGeometry, pieceGeometry}from './geometry.ts';
import {frameCamera, turnAround}from './camera.ts';
import type {OrbitControlsR110}from './controls.ts';

// Light intensities. r155+ lighting no longer multiplies by π, so the old r110 values are scaled by π to keep the look;
// the point light's distance falloff also changed shape and 0.55 is the old/new ratio across the board at its place.
// With shadows on, the shadow light is the main light and point and hemisphere are a low fill, so piece sides and shadows
// have contrast; the main light is set so tops of pieces and squares keep the brightness they had before real shadows.
// Ambient replaces all three when shadows are off.
export const LIGHT = {
	point: 1.8 * Math.PI * 0.55 * 0.06,
	// ×3 lightens the sides of pieces, which only the fill lights reach, tuned by eye
	hemisphere: 0.6 * Math.PI * 0.144 * 3,
	shadow: 2.3,
	ambient: 1.0 * Math.PI
};
const SHADOW_LIGHT_DISTANCE = 600;
const TABLE = {width: 1280, depth: 920, height: 50};
const LETTER_SIZE = 12;
const BORDER_OFFSET = 27;
// the overlay's part of an uploaded image, which holds every board size
const OVERLAY_MAP: Record<number, {size: number; offset: [number, number]; repeat: [number, number]}> = {
	3: {size: 270, offset: [0.5333, 0.0556], repeat: [0.2, 0.1667]},
	4: {size: 360, offset: [0, 0], repeat: [0.2667, 0.2222]},
	5: {size: 450, offset: [0.5333, 0.2778], repeat: [0.3333, 0.2778]},
	6: {size: 540, offset: [0, 0.2222], repeat: [0.4, 0.3333]},
	7: {size: 630, offset: [0.5333, 0.6111], repeat: [0.4667, 0.3889]},
	8: {size: 720, offset: [0.0007, 0.5556], repeat: [0.5333, 0.4444]}
};
// The shadow light is overhead, so a piece resting on the board hides its own shadow. A soft dark patch around its
// base shows where it touches; lifted, the patch hides and the real shadow shows. The board's fades over a wider margin.
const CONTACT_MARGIN = 8;
const BOARD_CONTACT_MARGIN = 20;

// What the scene needs from the page
export interface Page {
	settings(): Settings;
	// the part of the window the header, side panels and padding cover, in CSS pixels
	cuts(): {top: number; left: number; right: number; bottom: number};
	// black's side of the board towards the player: they play black in a game of their own
	blackSide(): boolean;
	mobile: boolean;
	dark(): boolean;
}

type Kind = 'flat' | 'wall' | 'cap';
interface PieceMesh extends Mesh {userData: {entity: Entity}}

export class BoardScene{
	readonly renderer: WebGLRenderer;
	readonly scene = new Scene();
	camera!: PerspectiveCamera | OrthographicCamera;
	controls!: OrbitControlsR110;
	readonly materials: Materials;
	readonly customPieces: CustomPieces;
	world!: BoardWorld;
	readonly shadowLight = new DirectionalLight(0xffffff, LIGHT.shadow);
	pointLight = new PointLight(0x999999, LIGHT.point, 0, 0);
	hemisphereLight = new HemisphereLight(0xffffff, 0xffffff, LIGHT.hemisphere);
	ambientLight = new AmbientLight(0xffffff, 0);
	table!: Mesh;
	shadowPlane!: Mesh;
	overlay: Mesh | null = null;
	squares: Mesh[] = [];
	borders: Mesh[] = [];
	letters: Mesh[] = [];
	readonly boardShadow = new Mesh(new PlaneGeometry(1, 1));
	private highlighter: Mesh;
	private lastMoveRing: Mesh;
	private meshes = new Map<Entity, PieceMesh>();
	private models = new Map<Entity, {model: Object3D; key: string}>();
	private contactShadows = new Map<Entity, Mesh>();
	private contactMaterials = new Map<string, MeshBasicMaterial>();
	private font: Font | null = null;
	private raycaster = new Raycaster();
	// the player's side of the board is black's
	side: Side = 'white';
	pixelRatio = 1;
	// anything that changes the picture but not a position below, so the next frame is drawn
	private changes = 0;
	private lastHash = NaN;
	private lastDrawn = 0;
	// the square a click would act on, in the color of the player to move, and the last move's
	hover: {square: Square; white: boolean} | null = null;
	lastMove: {square: Square; white: boolean} | null = null;

	constructor(readonly canvas: HTMLCanvasElement, private page: Page){
		const s = page.settings();
		this.renderer = new WebGLRenderer({canvas, antialias: s.antialiasing});
		this.renderer.shadowMap.enabled = true;
		// PCFShadowMap is soft in r187+ (it samples around each point using shadow.radius)
		this.renderer.shadowMap.type = PCFShadowMap;
		this.materials = new Materials(page.settings, () => this.changed());
		this.materials.anisotropy = Math.min([1, 4, 8, 16][s.aniso], Math.min(this.renderer.capabilities.getMaxAnisotropy() || 1, 16));
		this.customPieces = new CustomPieces(this.renderer, () => {
			const d = this.world.dims;
			return {pieceSize: d.pieceSize, pieceHeight: d.pieceHeight, capRadius: capRadius(d), capHeight: capHeight(d)};
		}, () => this.renderSystem(true));
		// pieces showing a custom model hide their built-in mesh on layer 1, which is not drawn but can still be clicked
		this.raycaster.layers.enable(1);
		const ring = new TorusGeometry(90 / 2 + 5, 3, 16, 100);
		this.highlighter = new Mesh(ring, this.materials.highlighter);
		this.highlighter.rotateX(Math.PI / 2);
		this.lastMoveRing = new Mesh(ring, this.materials.lastMoveHighlighter);
		this.lastMoveRing.rotateX(Math.PI / 2);
		this.shadowLight.position.set(0, SHADOW_LIGHT_DISTANCE, 0);
		this.shadowLight.castShadow = true;
		this.shadowLight.shadow.bias = -0.001;
		// pieces also receive shadows; pushing the lookup out along the surface normal keeps them from shadowing themselves
		this.shadowLight.shadow.normalBias = 0.5;
		this.boardShadow.rotation.x = -Math.PI / 2;
		this.applyRenderer();
		this.resize();
	}

	changed(): void{
		this.changes++;
	}

	// ---- settings ----

	applyRenderer(): void{
		const s = this.page.settings();
		this.renderer.setClearColor(new ThreeColor(s.clearColor ?? (this.page.dark() ? boardDefaults.backgroundColor : '#dddddd')), 1);
		this.renderer.toneMapping = (THREE as unknown as Record<string, ToneMapping>)[s.toneMapping];
		this.renderer.toneMappingExposure = s.lighting.exposure / 100;
		// tone mapping is compiled into each material's shader
		this.scene.traverse((o) => {
			const m = (o as Mesh).material as Material | undefined;
			if(m){m.needsUpdate = true;}
		});
		const size = s.shadowMapSize;
		if(this.shadowLight.shadow.mapSize.x !== size){
			this.shadowLight.shadow.mapSize.set(size, size);
			// three.js makes a new map at the new size when the old one is gone
			this.shadowLight.shadow.map?.dispose();
			this.shadowLight.shadow.map = null;
		}
		this.changed();
	}

	// the lights from the lighting settings, and the shadows on or off
	applyLighting(): void{
		const s = this.page.settings();
		const l = s.lighting;
		const brightness = l.brightness / 100, fill = brightness / (l.shadow / 100);
		const shadows = s.shadows;
		// warm lights lose blue and some green, cool ones lose red
		const w = l.warmth / 100;
		const tint = w >= 0 ? new ThreeColor(1, 1 - 0.12 * w, 1 - 0.35 * w) : new ThreeColor(1 + 0.3 * w, 1 + 0.1 * w, 1);
		this.placeShadowLight();
		this.shadowLight.castShadow = shadows;
		this.shadowLight.intensity = shadows ? LIGHT.shadow * brightness : 0;
		this.shadowLight.color.copy(tint);
		this.shadowLight.shadow.radius = l.softness;
		this.renderer.shadowMap.enabled = shadows;
		this.pointLight.position.set(0, l.height, -45);
		this.pointLight.intensity = shadows ? LIGHT.point * l.point * fill : 0;
		this.pointLight.color.setHex(0x999999).multiply(tint);
		this.hemisphereLight.intensity = shadows ? LIGHT.hemisphere * fill * l.fill / 100 : 0;
		this.ambientLight.intensity = shadows ? 0 : LIGHT.ambient * brightness;
		this.ambientLight.color.copy(tint);
		if(this.table){
			(this.table.material as MeshLambertMaterial).color.setScalar(l.table / 100);
			this.table.receiveShadow = shadows;
		}
		for(const m of [...this.meshes.values(), ...this.squares]){m.receiveShadow = shadows;}
		this.renderer.toneMappingExposure = l.exposure / 100;
		this.changed();
	}

	applyTable(): void{
		const show = this.page.settings().showTable ?? (this.page.mobile && this.page.dark());
		this.table.visible = show;
		this.shadowPlane.visible = !show;
		this.changed();
	}

	applyLetters(): void{
		const hidden = this.page.settings().hideBorderText;
		for(const l of this.letters){l.visible = !hidden;}
		this.materials.updateLetter();
	}

	// an uploaded overlay first, then the chosen preset, its own image for this board size
	applyOverlay(): void{
		if(this.overlay){
			this.scene.remove(this.overlay);
			this.overlay = null;
		}
		const uploaded = localStorage.getItem('boardOverlay');
		const id = this.page.settings().overlay;
		const size = this.world.setup.size;
		if(uploaded){this.addOverlay(uploaded, false);}
		else if(id !== 'none'){this.addOverlay(`images/board/overlays/${overlaysMap[id && overlaysMap[id] ? id : boardDefaults.overlay].file}_${size}.webp`, true);}
		this.changed();
	}

	private addOverlay(url: string, ownSize: boolean): void{
		const part = OVERLAY_MAP[this.world.setup.size];
		const texture = srgb(new TextureLoader().load(url, () => this.changed()));
		texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
		if(!ownSize){
			texture.offset.set(...part.offset);
			texture.repeat.set(...part.repeat);
		}
		texture.magFilter = LinearFilter;
		texture.minFilter = LinearFilter;
		texture.generateMipmaps = true;
		texture.anisotropy = 4;
		this.overlay = new Mesh(new BoxGeometry(part.size, 2, part.size), new MeshLambertMaterial({map: texture}));
		this.overlay.position.set(0, 7, 0);
		this.overlay.receiveShadow = true;
		this.overlay.renderOrder = 0;
		this.scene.add(this.overlay);
	}

	applySquares(): void{
		this.materials.updateSquares(() => {
			for(const sq of this.squares){sq.material = this.squareMaterial(sq.userData as Square);}
			this.changed();
		});
	}

	applyPieceStyles(): void{
		this.materials.updatePieces(() => this.renderSystem(true));
		this.renderSystem(true);
	}

	// ---- the board ----

	// everything for a new board: the scenery, and a mesh for every piece of the world
	build(world: BoardWorld): void{
		this.world = world;
		this.scene.clear();
		for(const m of this.meshes.values()){m.geometry.dispose();}
		this.meshes.clear();
		this.models.clear();
		this.contactShadows.clear();
		this.scene.add(this.shadowLight, this.shadowLight.target, this.pointLight, this.hemisphereLight, this.ambientLight);
		this.hemisphereLight.color.setHSL(0.15, 0.1, 0.7);
		this.hemisphereLight.groundColor.setHSL(0.1, 0.8, 1);
		this.addTable();
		this.addBoard();
		this.applyOverlay();
		this.renderSystem(true);
		this.applyLighting();
		this.hover = null;
		this.lastMove = null;
		// back to white's side, so the new game turns from there
		if(this.side === 'black'){
			turnAround(this.camera, this.controls);
			this.side = 'white';
		}
		this.frame();
	}

	private addTable(): void{
		const material = new MeshLambertMaterial({map: srgb(new TextureLoader().load('images/wooden_table.webp', () => this.changed()))});
		this.table = new Mesh(burredBox(TABLE.width, TABLE.height, TABLE.depth, 5, 5, 5), material);
		this.table.position.set(0, -(TABLE.height + this.world.dims.squareHeight) / 2, 0);
		this.scene.add(this.table);
		// with the table hidden, the shadows fall on a plane that is invisible but for them
		this.shadowPlane = new Mesh(new PlaneGeometry(TABLE.width * 2, TABLE.depth * 2), new ShadowMaterial({opacity: 0.3}));
		this.shadowPlane.rotation.x = -Math.PI / 2;
		this.shadowPlane.position.set(0, -this.world.dims.squareHeight / 2 - 0.5, 0);
		this.shadowPlane.receiveShadow = true;
		this.scene.add(this.shadowPlane);
		this.applyTable();
	}

	private squareMaterial({file, rank}: Square): MeshLambertMaterial{
		return (file + this.world.setup.size - 1 - rank) % 2 ? this.materials.white_sqr : this.materials.black_sqr;
	}

	private addBoard(): void{
		const d = this.world.dims;
		this.squares = [];
		for(let file = 0; file < d.size; file++){
			for(let rank = d.size - 1; rank >= 0; rank--){
				const geometry = new BoxGeometry(d.square, d.squareHeight, d.square);
				geometry.center();
				const sq = new Mesh(geometry, this.squareMaterial({file, rank}));
				sq.position.copy(squareCentre(d, {file, rank}));
				sq.userData = {file, rank};
				sq.receiveShadow = sq.castShadow = true;
				this.squares.push(sq);
				this.scene.add(sq);
			}
		}
		this.addBorders();
		this.addLetters();
	}

	private addBorders(): void{
		const d = this.world.dims;
		const edge = halfBoard(d);
		this.materials.updateBorder();
		const geometry = new BoxGeometry(edge * 2, d.pieceHeight, d.border);
		geometry.center();
		// the same geometry for all four, overlapping at the corners
		this.borders = ([[0, -edge + d.border / 2, 0], [0, edge - d.border / 2, Math.PI], [-edge + d.border / 2, 0, Math.PI / 2], [edge - d.border / 2, 0, -Math.PI / 2]] as const).map(([x, z, turn]) => {
			const border = new Mesh(geometry, this.materials.border);
			border.position.set(x, 0, z);
			border.rotateY(turn);
			border.receiveShadow = border.castShadow = true;
			this.scene.add(border);
			return border;
		});
	}

	private addLetters(): void{
		this.letters = [];
		this.materials.updateLetter();
		const world = this.world;
		const place = (font: Font) => {
			// a newer board may have been built while the font loaded
			if(this.world !== world){return;}
			this.font = font;
			const d = world.dims;
			const start = -((d.size - 1) * d.square) / 2, end = -start;
			const visible = !this.page.settings().hideBorderText;
			const letter = (text: string, x: number, z: number, turns: [number, number][]) => {
				const mesh = new Mesh(new TextGeometry(text, {size: LETTER_SIZE, depth: 1, font}), this.materials.letter);
				for(const [axis, angle] of turns){
					if(axis === 0){mesh.rotateX(angle);}
					else if(axis === 1){mesh.rotateY(angle);}
					else{mesh.rotateZ(angle);}
				}
				mesh.position.set(x, d.squareHeight / 2, z);
				mesh.visible = visible;
				this.letters.push(mesh);
			};
			for(let i = 0; i < d.size; i++){
				const file = String.fromCharCode(65 + i), rank = String(i + 1);
				letter(file, start + LETTER_SIZE / 2 + i * d.square, start - BORDER_OFFSET * 2 - LETTER_SIZE, [[0, Math.PI / 2], [1, Math.PI]]);
				letter(file, start - LETTER_SIZE / 2 + i * d.square, end + BORDER_OFFSET * 2 + LETTER_SIZE, [[0, -Math.PI / 2]]);
				letter(rank, start - BORDER_OFFSET * 2 - LETTER_SIZE, end + LETTER_SIZE / 2 - i * d.square, [[0, -Math.PI / 2]]);
				letter(rank, end + BORDER_OFFSET * 2 + LETTER_SIZE, end - LETTER_SIZE / 2 - i * d.square, [[0, -Math.PI / 2], [2, Math.PI]]);
			}
			this.scene.add(...this.letters);
			this.changed();
		};
		if(this.font){place(this.font);}
		else{new FontLoader().load('fonts/helvetiker_regular.typeface.json', place);}
	}

	// ---- the camera ----

	// frames the camera around the board, keeping the way the view was turned
	frame(): void{
		const s = this.page.settings();
		const looking = this.camera && this.controls ? this.camera.position.clone().sub(this.controls.target) : undefined;
		this.controls?.dispose();
		const canvas = this.renderer.domElement;
		({camera: this.camera, controls: this.controls} = frameCamera(this.world.dims, {
			width: innerWidth, height: innerHeight, cut: this.page.cuts(), pixelRatio: this.pixelRatio,
			canvasWidth: canvas.width, canvasHeight: canvas.height, perspective: s.perspective, fixed: s.fixedCamera, mobile: this.page.mobile
		}, canvas, looking));
		if(s.fixedCamera){this.side = 'white';}
		this.faceSide();
		this.changed();
	}

	// turns the view to the player's side of the board: black's in a game they play as black
	faceSide(): void{
		const want: Side = this.page.blackSide() && this.page.settings().autoRotate ? 'black' : 'white';
		if(want !== this.side){
			turnAround(this.camera, this.controls);
			this.side = want;
			this.changed();
		}
	}

	resize(): void{
		const scale = [0.5, Math.SQRT1_2, 1, Math.SQRT2, 2][this.page.settings().renderScale];
		this.renderer.setSize(document.documentElement.clientWidth, document.documentElement.clientHeight);
		this.pixelRatio = (devicePixelRatio || 1) * scale;
		this.renderer.setPixelRatio(this.pixelRatio);
		this.changed();
	}

	// ---- the render system: piece entities to meshes ----

	private kind(e: Entity): Kind{
		return this.world.get(e, 'piece')!.cap ? 'cap' : this.world.isWall(e) ? 'wall' : 'flat';
	}

	// Gives every piece a mesh in its color's material and draws it at its pose. full: the piece size or
	// styles changed too, so every mesh takes new geometry and its custom model again.
	renderSystem(full = false): void{
		const w = this.world, d = w.dims;
		// one geometry per color and kind, shared by its pieces, made when first needed
		const geometries = new Map<string, BufferGeometry>();
		const geometry = (color: Side, cap: boolean) => {
			const key = color + cap;
			if(!geometries.has(key)){
				const multi = this.materials.multiFile(color, cap);
				geometries.set(key, cap ? capGeometry(capRadius(d), capHeight(d), multi) : pieceGeometry(d.pieceSize, d.pieceHeight, multi));
			}
			return geometries.get(key)!;
		};
		for(const e of w.pieces()){
			const {color, cap} = w.get(e, 'piece')!;
			let mesh = this.meshes.get(e);
			const fresh = !mesh;
			if(!mesh){
				mesh = new Mesh() as PieceMesh;
				mesh.userData = {entity: e};
				mesh.castShadow = true;
				mesh.receiveShadow = this.page.settings().shadows;
				this.meshes.set(e, mesh);
				this.scene.add(mesh);
			}
			if(full || fresh){mesh.geometry = geometry(color, cap);}
			mesh.material = cap ? this.materials[`${color}_cap`] : this.materials[`${color}_piece`];
			const pose = w.get(e, 'pose') ?? w.get(e, 'target');
			if(pose){
				mesh.position.copy(pose.position);
				mesh.quaternion.copy(pose.quaternion);
			}
			mesh.visible = !w.has(e, 'hidden');
			this.applyModel(e, mesh, color, cap, full || fresh);
		}
		// positions are in the scene hash; new geometry or materials are not
		if(full){this.changed();}
	}

	// a custom model in place of the built-in mesh, which moves to layer 1: not drawn, still clicked
	private applyModel(e: Entity, mesh: PieceMesh, color: Side, cap: boolean, force: boolean): void{
		const wall = this.world.isWall(e);
		const key = `${color}${cap}${wall}`;
		const current = this.models.get(e);
		if(current && current.key === key && !force){return;}
		if(current){mesh.remove(current.model);}
		this.models.delete(e);
		const model = this.customPieces.modelFor(color, cap, wall);
		mesh.layers.set(model ? 1 : 0);
		if(!model){return;}
		model.traverse((o) => {
			// shadows follow the piece's own
			if((o as Mesh).isMesh){Object.defineProperty(o, 'castShadow', {get: () => mesh.castShadow, set(){}});}
		});
		mesh.add(model);
		this.models.set(e, {model, key});
	}

	mesh(e: Entity): Mesh | undefined{
		return this.meshes.get(e);
	}

	model(e: Entity): Object3D | null{
		return this.models.get(e)?.model ?? null;
	}

	contactShadow(e: Entity): Mesh | undefined{
		return this.contactShadows.get(e);
	}

	// ---- shadows ----

	// where the shadow light shines from: angle tilts it from overhead, direction turns it around the board
	placeShadowLight(): void{
		const s = this.page.settings();
		const tilt = s.lighting.angle * Math.PI / 180;
		const turn = s.lighting.direction * Math.PI / 180 + (s.lightFollowsCamera && this.controls ? this.controls.getAzimuthalAngle() : 0);
		this.shadowLight.position.set(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)).multiplyScalar(SHADOW_LIGHT_DISTANCE);
		this.fitShadowCamera();
	}

	// The shadow light's view, the only area that gets shadows, fitted around the table area from wherever the light
	// shines: turned or tilted, a box sized for the table no longer covers the table's corners.
	private fitShadowCamera(): void{
		if(!this.world){return;}
		const d = this.world.dims;
		const reach = d.size * d.square / 2 + d.border + d.reserveGap + d.pieceSize * 2;
		// up to the tallest stack's top: a piece size above its top piece's centre covers any piece shape
		const top = [...this.meshes.values()].reduce((t, p) => Math.max(t, p.position.y + d.pieceSize), d.pieceSize);
		const cam = this.shadowLight.shadow.camera;
		cam.position.copy(this.shadowLight.position);
		cam.lookAt(this.shadowLight.target.position);
		cam.updateMatrixWorld();
		const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity), corner = new Vector3();
		for(let i = 0; i < 8; i++){
			corner.set(i & 1 ? reach : -reach, i & 2 ? top : -TABLE.height, i & 4 ? reach : -reach).applyMatrix4(cam.matrixWorldInverse);
			min.min(corner);
			max.max(corner);
		}
		cam.left = min.x;
		cam.right = max.x;
		cam.bottom = min.y;
		cam.top = max.y;
		// the camera looks down its -z; an orthographic camera can start behind its position
		cam.near = -max.z;
		// a tall stack's shadow lands far beyond the table area: reach as far as the light travels from its top down to the table
		cam.far = -min.z + (top + TABLE.height) * this.shadowLight.position.length() / this.shadowLight.position.y;
		cam.updateProjectionMatrix();
	}

	// a soft-edged footprint of width × depth, or a circle that wide, fading out over its margin
	private contactMaterial(width: number, depth: number, circle: boolean, margin = CONTACT_MARGIN): MeshBasicMaterial{
		const key = `${width}x${depth}${circle ? 'o' : ''}m${margin}`;
		let material = this.contactMaterials.get(key);
		if(!material){
			// texture pixels per unit, fewer for the board so its texture stays small
			const scale = Math.min(2, 1024 / (Math.max(width, depth) + margin * 2));
			const c = document.createElement('canvas');
			c.width = Math.round((width + margin * 2) * scale);
			c.height = Math.round((depth + margin * 2) * scale);
			const ctx = c.getContext('2d')!;
			ctx.filter = `blur(${margin * scale / 2}px)`;
			ctx.fillStyle = '#000';
			if(circle){
				ctx.beginPath();
				ctx.arc(c.width / 2, c.height / 2, width * scale / 2, 0, Math.PI * 2);
				ctx.fill();
			}
			else{ctx.fillRect(margin * scale, margin * scale, width * scale, depth * scale);}
			material = new MeshBasicMaterial({
				color: 0x000000, map: new CanvasTexture(c), transparent: true, depthWrite: false,
				polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
			});
			this.contactMaterials.set(key, material);
		}
		return material;
	}

	// a contact shadow under the board and under every piece whose base rests on the board or table, hidden otherwise
	updateContactShadows(): void{
		const w = this.world, d = w.dims;
		const shadows = this.page.settings().shadows;
		// in shadow only the fill light is left, so the shadow light's share of the light on a top surface is how dark a shadow is
		const fill = this.pointLight.intensity + this.hemisphereLight.intensity;
		const opacity = this.shadowLight.intensity / (this.shadowLight.intensity + fill);
		const boardWidth = halfBoard(d) * 2;
		if(this.boardShadow.parent !== this.scene){this.scene.add(this.boardShadow);}
		this.boardShadow.visible = shadows;
		this.boardShadow.material = this.contactMaterial(boardWidth, boardWidth, false, BOARD_CONTACT_MARGIN);
		(this.boardShadow.material as MeshBasicMaterial).opacity = opacity;
		this.boardShadow.scale.set(boardWidth + BOARD_CONTACT_MARGIN * 2, boardWidth + BOARD_CONTACT_MARGIN * 2, 1);
		this.boardShadow.position.set(0, -d.squareHeight / 2, 0);
		// the overlay, when there is one, covers the squares and stands a little above them
		const overlay = this.overlay;
		const boardTop = overlay?.parent ? Math.max(d.squareHeight / 2, overlay.position.y + (overlay.geometry as BoxGeometry).parameters.height / 2) : d.squareHeight / 2;
		const axis = new Vector3();
		for(const [e, piece] of this.meshes){
			const kind = this.kind(e);
			const [half, width, depth] = kind === 'cap' ? [capHeight(d) / 2, capRadius(d) * 2, capRadius(d) * 2]
				: kind === 'wall' ? [d.pieceSize / 2, d.pieceSize, d.pieceHeight] : [d.pieceHeight / 2, d.pieceSize, d.pieceSize];
			const base = piece.position.y - half;
			const on = w.get(e, 'on'), inHand = w.has(e, 'hand');
			// pieces on a square rest on the board only at the bottom of the stack; unplayed pieces rest on the table
			const surface = on || inHand ? d.squareHeight / 2 : -d.squareHeight / 2;
			// a custom model's own shadow outlines it; a patch the size of the built-in piece would be a dark blob around it
			const resting = !this.models.has(e) && Math.abs(base - surface) < 0.5 && !inHand && (!on || on.level === 0);
			let patch = this.contactShadows.get(e);
			if(!patch){
				if(!resting || !shadows){continue;}
				patch = new Mesh(new PlaneGeometry(1, 1));
				patch.rotation.order = 'YXZ';
				patch.rotation.x = -Math.PI / 2;
				this.contactShadows.set(e, patch);
			}
			if(patch.parent !== this.scene){this.scene.add(patch);}
			patch.visible = resting && shadows;
			if(!patch.visible){continue;}
			patch.material = this.contactMaterial(width, depth, kind === 'cap');
			(patch.material as MeshBasicMaterial).opacity = opacity;
			patch.scale.set(width + CONTACT_MARGIN * 2, depth + CONTACT_MARGIN * 2, 1);
			patch.position.set(piece.position.x, on ? boardTop : surface, piece.position.z);
			// turn with the piece: its local x is the long side of a wall, whichever way it was stood up
			axis.set(1, 0, 0).applyQuaternion(piece.quaternion);
			patch.rotation.y = Math.atan2(-axis.z, axis.x);
		}
	}

	// ---- picking ----

	// what is under a point of the canvas, in CSS pixels from its corner
	pick(x: number, y: number, clickThrough: boolean): Pick{
		const canvas = this.renderer.domElement;
		const mouse = new Vector2(this.pixelRatio * x / canvas.width * 2 - 1, -(this.pixelRatio * y / canvas.height) * 2 + 1);
		this.raycaster.setFromCamera(mouse, this.camera);
		for(const hit of this.raycaster.intersectObjects(this.scene.children)){
			let o: Object3D = hit.object;
			// a custom model is a child of its piece
			while(o.parent && o.parent !== this.scene){o = o.parent;}
			if(this.squares.includes(o as Mesh)){return {square: o.userData as Square};}
			const e = (o as PieceMesh).userData?.entity;
			if(e === undefined || !this.meshes.has(e)){continue;}
			const at = this.world.get(e, 'on') ?? this.world.get(e, 'hand');
			if(!at){return {piece: e};}
			if(!clickThrough){return {square: {file: at.file, rank: at.rank}};}
		}
		return null;
	}

	// ---- drawing ----

	private ring(mesh: Mesh, at: {square: Square; white: boolean} | null, hide = false): void{
		if(!at || hide){
			this.scene.remove(mesh);
			return;
		}
		(mesh.material as MeshBasicMaterial).color.setHex(at.white ? 0xffffff : 0x000000);
		mesh.position.copy(squareCentre(this.world.dims, at.square)).setY(this.world.dims.squareHeight / 2);
		this.scene.add(mesh);
	}

	// a number that changes when anything drawn moves
	private hash(): number{
		let hash = 0, multiplier = 1;
		const add = (n: number) => {
			hash += n * multiplier;
			multiplier *= 1.0010472219;
		};
		const point = (p: Vector3) => {add(p.x); add(p.y); add(p.z);};
		point(this.camera.position);
		point(this.controls.target);
		add(this.camera.zoom);
		for(const m of this.meshes.values()){point(m.position); add(m.visible ? 1 : 0);}
		add(innerWidth);
		add(innerHeight);
		add(this.pixelRatio);
		add(this.changes);
		for(const r of [this.hover, this.lastMove]){
			if(r){add(r.square.file + 1); add(r.square.rank + 1); add(r.white ? 1 : 2);}
		}
		return hash;
	}

	// once a frame: draws when anything changed, and once a second anyway (textures arriving, lights)
	draw(now: number): void{
		this.controls.update();
		const showLast = this.page.settings().showLastMove;
		const hoverOnLast = this.hover && this.lastMove && this.hover.square.file === this.lastMove.square.file && this.hover.square.rank === this.lastMove.square.rank;
		this.ring(this.highlighter, this.hover);
		// the last move's ring hides while the square under the mouse is lit
		this.ring(this.lastMoveRing, showLast ? this.lastMove : null, Boolean(hoverOnLast));
		const hash = this.hash();
		if(hash === this.lastHash && this.lastDrawn + 1000 > now){return;}
		this.lastHash = hash;
		this.lastDrawn = now;
		// also refits the shadow area as stacks grow
		this.placeShadowLight();
		this.updateContactShadows();
		this.renderer.render(this.scene, this.camera);
	}
}
