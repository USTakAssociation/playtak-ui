// The 3D board's materials: squares, pieces and capstones in the chosen styles, the border, the letters and
// the highlight rings. A new style's textures load before they replace the old ones, so nothing shows untextured.
import {Color as ThreeColor, MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace, TextureLoader, type Texture}from 'three';
import type {Settings}from '../../settings/schema.ts';
import {boardDefaults, piecesMap, squaresMap}from '../../settings/styles.ts';

export type Side = 'white' | 'black';

export function srgb(texture: Texture): Texture{
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

const hex = (color: string) => new ThreeColor(color);

export class Materials{
	white_piece = new MeshLambertMaterial({color: 0xd4b375});
	black_piece = new MeshLambertMaterial({color: 0x573312});
	white_cap = new MeshLambertMaterial({color: 0xd4b375});
	black_cap = new MeshLambertMaterial({color: 0x573312});
	white_sqr = new MeshLambertMaterial({color: 0xe6d4a7});
	black_sqr = new MeshLambertMaterial({color: 0xba6639});
	border = new MeshLambertMaterial({color: 0x6f4734});
	letter = new MeshBasicMaterial({color: 0xffffff});
	highlighter = new MeshBasicMaterial({color: 0xffffff});
	lastMoveHighlighter = new MeshBasicMaterial({color: 0x000000});
	// the anisotropic filtering textures get, at most what the GPU offers
	anisotropy = 1;

	constructor(private settings: () => Settings, private changed: () => void){}

	// a color's style: the chosen one while it is still on offer, otherwise the default
	pieceStyle(side: Side): string{
		const id = this.settings()[side === 'white' ? 'pieceStyleWhite' : 'pieceStyleBlack'];
		return id && piecesMap[id] ? id : boardDefaults[`${side}Pieces`];
	}

	capStyle(side: Side): string{
		const id = this.settings()[side === 'white' ? 'pieceStyleWhite' : 'pieceStyleBlack'];
		return id && piecesMap[id] ? id : boardDefaults[`${side}Caps`];
	}

	squareStyle(side: Side): string{
		const id = this.settings()[side === 'white' ? 'boardStyleWhite' : 'boardStyleBlack'];
		return id && squaresMap[id] ? id : boardDefaults[`${side}Squares`];
	}

	multiFile(side: Side, cap: boolean): boolean{
		return Boolean(piecesMap[cap ? this.capStyle(side) : this.pieceStyle(side)].multi_file);
	}

	// an uploaded texture in use, else the style's image
	private pieceTexture(side: Side, cap: boolean): string{
		const custom = this.settings()[side === 'white' ? 'customPieceWhite' : 'customPieceBlack'];
		if(custom){return localStorage[custom];}
		const style = piecesMap[cap ? this.capStyle(side) : this.pieceStyle(side)];
		if(style.image){return style.image;}
		const file = style.file ?? '';
		return `images/pieces/${cap && style.multi_file ? file.replace('pieces', 'caps') : file}.webp`;
	}

	private load(url: string, done: () => void): Texture{
		const texture = srgb(new TextureLoader().load(url, done, undefined, done));
		if(this.anisotropy > 1){texture.anisotropy = this.anisotropy;}
		return texture;
	}

	// loads all four piece textures, then calls back to put them on the pieces; one that fails still counts
	updatePieces(applied: () => void): void{
		let loaded = 0;
		const done = () => {
			this.changed();
			if(++loaded === 4){
				Object.assign(this, next);
				applied();
			}
		};
		const make = (side: Side, cap: boolean) => new MeshLambertMaterial({map: this.load(this.pieceTexture(side, cap), done)});
		const next = {black_piece: make('black', false), white_piece: make('white', false), white_cap: make('white', true), black_cap: make('black', true)};
	}

	updateSquares(applied: () => void): void{
		let loaded = 0;
		const done = () => {
			this.changed();
			if(++loaded === 2){
				Object.assign(this, next);
				applied();
			}
		};
		const make = (side: Side) => new MeshLambertMaterial({map: this.load(`images/board/${squaresMap[this.squareStyle(side)].file}.webp`, done), transparent: true});
		const next = {white_sqr: make('white'), black_sqr: make('black')};
	}

	// a border texture saved by an old version of the site, else the border color
	updateBorder(): void{
		const texture = localStorage.getItem('borderTexture');
		if(texture){
			this.border = new MeshLambertMaterial({map: srgb(new TextureLoader().load(texture)), transparent: true});
			return;
		}
		this.border.color.copy(hex(this.settings().borderColor || boardDefaults.borderColor));
		this.changed();
	}

	updateLetter(): void{
		this.letter.color.copy(hex(this.settings().letterColor || boardDefaults.letterColor));
		this.changed();
	}
}
