<script setup lang="ts">
// The 3D board's settings: pieces, board, table, lighting, camera and performance.
import Input from '../../shared/ui/Input.vue';
import Select from '../../shared/ui/Select.vue';
import Button from '../../shared/ui/Button.vue';
import {computed}from 'vue';
import {useSettingsStore}from './store.ts';
import {isDark}from './page.ts';
import {drawer, type Color}from './drawer.ts';
import {deleteCustomPiece, removeCustomOverlay, removeCustomPieces, uploadCustomPieces, uploadOverlay, uploadPieceTexture}from '../board/boards.ts';
import StyleMenu, {type StyleItem}from './StyleMenu.vue';
import SettingsGroup from './SettingsGroup.vue';
import LightingSettings from './LightingSettings.vue';
import {boardDefaults, isMobileUserAgent, overlaysMap, pieceStylesFor, squaresMap, themeBackground}from './styles.ts';

const values = useSettingsStore().values;
const colors: Color[] = ['white', 'black'];
const isMobile = isMobileUserAgent();
const Color = (color: Color) => color === 'white' ? 'White' : 'Black';

function piecePicture(file: string, fixPosition: boolean){
	return {
		backgroundImage: `url('${file}')`, backgroundSize: fixPosition ? '135px' : '52px', minWidth: '52px', maxWidth: '52px', height: '52px',
		...fixPosition ? {backgroundPosition: '-75px -79px', backgroundRepeat: 'no-repeat'} : {}
	};
}

function pieceItems(color: Color): StyleItem[]{
	return pieceStylesFor(color).map((p) => ({
		id: p.id, elementId: `${color}_${p.id}_piece`, name: p.name, deletable: p.custom,
		picture: piecePicture(p.custom ? p.image! : `images/pieces/${p.file}.webp`, p.fix_position)
	}));
}
// each color's piece menu, rebuilt when a style is chosen or uploaded
const pieceMenus = computed(() => colors.map((color) => {
	const items = pieceItems(color), chosen = pieceStyle(color);
	return {color, items, chosen, label: items.find((p) => p.id === chosen)?.name ?? ''};
}));
function pieceStyle(color: Color){
	const id = values[`pieceStyle${Color(color)}`];
	return id && pieceStylesFor(color).some((p) => p.id === id) ? id : boardDefaults[`${color}Pieces`];
}
function choosePieces(color: Color, id: string){
	const custom = pieceStylesFor(color).find((p) => p.id === id)?.custom;
	values[`customPiece${Color(color)}`] = custom ? id : null;
	values[`pieceStyle${Color(color)}`] = id;
}

const squares = Object.values(squaresMap).sort((a, b) => a.order - b.order);
function squareItemsFor(color: Color): StyleItem[]{
	return squares.map((s) => {
		// a see-through square shows its preview
		const file = s.transparent ? `images/board/preview/${s.file}.webp` : `images/board/${s.file}.webp`;
		return {
			id: s.id, elementId: `${color}_${s.id}_square`, name: s.name,
			picture: {backgroundImage: `url('${file}')`, backgroundSize: '50px', minWidth: '50px', maxWidth: '50px', height: '50px'}
		};
	});
}
const squareItems = {white: squareItemsFor('white'), black: squareItemsFor('black')};
function squareStyle(color: Color){
	const id = values[`boardStyle${Color(color)}`];
	return id && squaresMap[id] ? id : boardDefaults[`${color}Squares`];
}

const overlayItems: StyleItem[] = [
	{id: 'none', elementId: 'none_overlay', name: 'None'},
	...Object.values(overlaysMap).sort((a, b) => a.name.localeCompare(b.name)).map((o) => ({
		id: o.id, elementId: `${o.id}_overlay`, name: o.name, picture: {
			backgroundImage: `url('images/board/overlays/${o.file}_5.webp')`, backgroundSize: 'cover', backgroundPosition: 'center',
			minWidth: '50px', maxWidth: '50px', height: '50px', borderRadius: '4px'
		}
	}))
];
const overlay = computed(() => values.overlay === 'none' || (values.overlay && overlaysMap[values.overlay]) ? values.overlay : boardDefaults.overlay);
function chooseOverlay(id: string){
	if(drawer.customOverlay){removeCustomOverlay();}
	values.overlay = id;
	// a preset brings its own border and letter colors
	if(id !== 'none'){
		values.borderColor = overlaysMap[id].border;
		values.letterColor = overlaysMap[id].text;
	}
}
function removeOverlay(){
	values.overlay = 'none';
	removeCustomOverlay();
}

const dark = computed(() => isDark(values.theme));

// the input an event came from
const target = (event: Event) => event.target as HTMLInputElement;
</script>

<template>
	<div id="3d-settings" class="board-3d-settings display--flex flex-direction--column gap--8">
		<SettingsGroup name="pieces" title="Pieces">
			<div v-for="menu of pieceMenus" :id="`${menu.color}_pieces_form`" :key="menu.color">
				{{ Color(menu.color) }} Pieces <br>
				<StyleMenu
					:button-id="`${menu.color}_piece_select`"
					:list-id="`${menu.color}_piece_options`"
					:label="menu.label"
					:items="menu.items"
					:chosen="menu.chosen"
					@choose="(id) => choosePieces(menu.color, id)"
					@delete="deleteCustomPiece"
				/>
			</div>
			<div>
				<label>
					Piece size <br>
					<input id="piece-size-slider" v-model.number="values.pieceSize" type="range" step="2" min="40" max="80"> <span id="piece-size-display">{{ values.pieceSize }}</span>
				</label>
			</div>
			<div>
				<label>
					<input id="wall-orientation" v-model="values.diagonalWalls" type="checkbox">
					Diagonal walls
				</label>
			</div>
			<div>
				<label>
					Custom Pieces
					<input id="piecetexture" type="file" accept="image/*" @change="uploadPieceTexture(target($event))">
				</label>
			</div>
			<div class="display--flex flex-direction--column gap--8">
				Custom 3D Pieces (.glb, objects named flat, wall, cap)
				<template v-for="color of colors" :key="color">
					<div :id="`custom-pieces-${color}-saved`" class="display--flex flex-wrap--wrap gap--8" :style="{display: drawer.customPiecesFiles[color] ? 'flex' : 'none', alignItems: 'center'}">
						{{ Color(color) }}: <span :id="`custom-pieces-${color}-name`">{{ drawer.customPiecesFiles[color] }}</span>
						<Button pill type="button" @click="removeCustomPieces(color)">Remove</Button>
					</div>
					<label :id="`custom-pieces-${color}-upload`" :style="{display: drawer.customPiecesFiles[color] ? 'none' : 'block'}">
						{{ Color(color) }}
						<input :id="`custom-pieces-${color}`" type="file" accept=".glb" @change="uploadCustomPieces(color, target($event))">
					</label>
				</template>
			</div>
		</SettingsGroup>
		<SettingsGroup name="board" title="Board">
			<div v-for="color of colors" :id="`${color}_squares_form`" :key="color">
				{{ Color(color) }} Squares <br>
				<StyleMenu
					:button-id="`${color}_square_select`"
					:list-id="`${color}_square_options`"
					:label="squaresMap[squareStyle(color)].name"
					:items="squareItems[color]"
					:chosen="squareStyle(color)"
					@choose="(id) => values[`boardStyle${Color(color)}`] = id"
				/>
			</div>
			<div id="overlay_form">
				Board Overlay<br>
				<StyleMenu
					button-id="overlay_select"
					list-id="overlay_options"
					:label="overlay === 'none' ? 'None' : overlaysMap[overlay!].name"
					:items="overlayItems"
					:chosen="overlay"
					@choose="chooseOverlay"
				/>
			</div>
			<div class="display--flex flex-direction--column gap--8">
				Custom Board Overlay
				<div id="remove-overlay" :style="{display: drawer.customOverlay ? 'inline-block' : 'none'}">
					<Button pill type="button" style="height: 3em" @click="removeOverlay">Remove Custom Overlay</Button>
				</div>
				<div id="board-overlay-form" :style="{display: drawer.customOverlay ? 'none' : 'block'}">
					<input id="board-overlay" type="file" accept="image/*" @change="uploadOverlay(target($event))">
				</div>
			</div>
			<div>
				<label>
					Border Color
					<Input id="borderColor" type="color" maxlength="7" minlength="7" :value="values.borderColor ?? boardDefaults.borderColor" @input="values.borderColor = target($event).value" />
				</label>
			</div>
			<div class="display--flex flex-direction--column gap--8">
				<div>
					<label>
						<input id="hide-border-text" v-model="values.hideBorderText" type="checkbox">
						Hide border text
					</label>
				</div>
				<div>
					<label>
						Border Text Color
						<Input id="letterColor" type="color" :value="values.letterColor ?? boardDefaults.letterColor" @input="values.letterColor = target($event).value" />
					</label>
				</div>
			</div>
			<div>
				<label>
					<input id="show-last-move" v-model="values.showLastMove" type="checkbox">
					Show last move highlighter
				</label>
			</div>
		</SettingsGroup>
		<SettingsGroup name="scene" title="Table & background">
			<div>
				<label>
					<input id="show-table" type="checkbox" :checked="values.showTable ?? (isMobile && dark)" @change="values.showTable = target($event).checked">
					Show table
				</label>
			</div>
			<div data-toggle="tooltip" data-placement="top" title="Examples: #000000, #ffffff, #606060">
				<label for="clearcolorbox">
					Background color
					<Input id="clearcolorbox" class="board-3d-settings__clear-color" type="color" maxlength="7" minlength="7" :value="values.clearColor ?? themeBackground(dark)" @input="values.clearColor = target($event).value" />
				</label>
			</div>
		</SettingsGroup>
		<LightingSettings />
		<SettingsGroup name="camera" title="Camera & moves">
			<div>
				<label>
					<input id="animations-checkbox" v-model="values.animations" type="checkbox">
					Animations
				</label>
			</div>
			<div>
				<label for="animation-speed-slider" style="display: block; margin-bottom: 5px;">
					Animation Speed: <span id="animation-speed-value">{{ values.animationSpeed.toFixed(1) }}x</span>
				</label>
				<input id="animation-speed-slider" v-model.number="values.animationSpeed" type="range" min="0.5" max="3" step="0.1" style="width: 100%; margin-bottom: 10px;">
			</div>
			<div data-toggle="tooltip" data-placement="top" title="How much objects grow smaller with distance">
				<label>
					Perspective <br>
					<input id="perspective-slider" v-model.number="values.perspective" type="range" step="10" min="0" max="150"> <span id="perspective-display">{{ values.perspective }}</span>
				</label>
			</div>
			<div data-toggle="tooltip" data-placement="top" title="Make the camera immoveable, makes moving easier, especially on touch screens">
				<label>
					<input id="fix-camera-checkbox" v-model="values.fixedCamera" type="checkbox">
					Fix camera
				</label>
			</div>
			<div data-toggle="tooltip" data-placement="top" title="Makes every stack selectable, even if it is obscured">
				<label>
					<input id="click-checkbox" v-model="values.clickThrough" type="checkbox">
					Click through stacks
				</label>
			</div>
			<div>
				<label>
					<input id="auto-rotate-checkbox" v-model="values.autoRotate" type="checkbox">
					Rotate board when player 2
				</label>
			</div>
		</SettingsGroup>
		<SettingsGroup name="performance" title="Performance">
			<div class="settings-group__row">
				<label for="shadow-quality-select" data-toggle="tooltip" data-placement="top" title="How detailed shadows are. Lower is faster on slow devices, higher gives sharper shadows.">Shadow quality</label>
				<Select id="shadow-quality-select" v-model.number="values.shadowMapSize">
					<option value="1024">Low</option>
					<option value="2048">Medium</option>
					<option value="4096">High</option>
				</Select>
			</div>
			<div data-toggle="tooltip" data-placement="top" title="Makes edges less jaggy, requires page reload to take effect">
				<label for="antialiasing-checkbox">
					<input id="antialiasing-checkbox" v-model="values.antialiasing" type="checkbox">
					Browser default anti-aliasing
				</label>
			</div>
			<div data-toggle="tooltip" data-placement="top" title="Makes textures sharper">
				<label>
					Anisotropic filtering
					<input id="aniso-slider" v-model.number="values.aniso" type="range" step="1" min="0" max="3"> <span id="aniso-display">{{ ['Off', '4x', '8x', '16x'][values.aniso] }}</span>
				</label>
			</div>
			<div data-toggle="tooltip" data-placement="top" title="Additional antialiasing, high performance impact">
				<label>
					Rendering scale
					<input id="scale-slider" v-model.number="values.renderScale" type="range" step="1" min="0" max="4"> <span id="scale-display">{{ ['0.5', '0.7', '1.0', '1.4', '2.0'][values.renderScale] }}</span>
				</label>
			</div>
		</SettingsGroup>
	</div>
</template>

<style scoped>
/* in 3D the switch is followed straight away by the settings; in 2D the credit line gives this room */
.board-3d-settings {
	margin-top: 16px;
}
.board-3d-settings__clear-color {
	width: 95px;
	display: inline-block;
}
</style>
