<script setup lang="ts">
// The drawer's board pane: the 2D/3D switch, then the settings of the board in use.
import Input from '../../shared/ui/Input.vue';
import Select from '../../shared/ui/Select.vue';
import Button from '../../shared/ui/Button.vue';
import {computed, ref}from 'vue';
import {useSettingsStore}from './store.ts';
import {isDark}from './page.ts';
import {defaults, type LightName}from './schema.ts';
import {board, drawer, type Color}from './drawer.ts';
import {notify}from '../../shared/notify.ts';
import StyleMenu, {type StyleItem}from './StyleMenu.vue';
import {
	boardDefaults, DEFAULT_NINJA_THEME, isMobileUserAgent, ninjaThemes, overlaysMap, pieceStylesFor, squaresMap, themeBackground
}from './styles.ts';

const settings = useSettingsStore();
const values = settings.values;
const colors: Color[] = ['white', 'black'];
const isMobile = isMobileUserAgent();
const Color = (color: Color) => color === 'white' ? 'White' : 'Black';

// ---- the 2D board ----

const ninjaTheme = computed(() => ninjaThemes.some((t) => t.id === values.ninjaTheme) ? values.ninjaTheme : DEFAULT_NINJA_THEME);
const customTheme = ref(values.ninjaCustomTheme ?? '');

function chooseNinjaTheme(id: string){
	values.ninjaTheme = id;
	values.ninjaCustomTheme = null;
}

function setCustomTheme(){
	try{
		JSON.parse(customTheme.value);
	}
	catch{
		notify('danger', 'Custom theme must be a valid JSON object with at least 10 characters');
		return;
	}
	if(customTheme.value.length < 10){
		notify('danger', 'Custom theme must be a valid JSON object with at least 10 characters');
		return;
	}
	values.ninjaCustomTheme = customTheme.value;
}

// ---- the 3D board ----

// which groups are open: as last left, or the first group alone
function groupOpen(name: string){
	return values.settingsGroups[name] ?? name === 'pieces';
}
function groupToggled(name: string, event: Event){
	const open = (event.target as HTMLDetailsElement).open;
	if(open !== groupOpen(name)){values.settingsGroups[name] = open;}
}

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
function pieceStyle(color: Color){
	const id = values[`pieceStyle${Color(color)}`];
	return id && pieceStylesFor(color).some((p) => p.id === id) ? id : boardDefaults[`${color}Pieces`];
}
function choosePieces(color: Color, id: string){
	const custom = pieceStylesFor(color).find((p) => p.id === id)?.custom;
	values[`customPiece${Color(color)}`] = custom ? id : null;
	values[`pieceStyle${Color(color)}`] = id;
}

const squareItems = Object.values(squaresMap).sort((a, b) => a.order - b.order);
function squareItemsFor(color: Color): StyleItem[]{
	return squareItems.map((s) => {
		// a see-through square shows its preview
		const file = s.transparent ? `images/board/preview/${s.file}.webp` : `images/board/${s.file}.webp`;
		return {
			id: s.id, elementId: `${color}_${s.id}_square`, name: s.name,
			picture: {backgroundImage: `url('${file}')`, backgroundSize: '50px', minWidth: '50px', maxWidth: '50px', height: '50px'}
		};
	});
}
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
	if(drawer.customOverlay){board.removeCustomOverlay();}
	values.overlay = id;
	// a preset brings its own border and letter colors
	if(id !== 'none'){
		values.borderColor = overlaysMap[id].border;
		values.letterColor = overlaysMap[id].text;
	}
}
function removeCustomOverlay(){
	values.overlay = 'none';
	board.removeCustomOverlay();
}

const dark = computed(() => isDark(values.theme));

// lighting sliders, in order; the shadow light's only matter with shadows on
interface Light{name: LightName; label: string; tip: string; min: number; max: number; step: number; unit: string}
const light = (name: LightName, label: string, tip: string, min: number, max: number, step: number, unit: string): Light =>
	({name, label, tip, min, max, step, unit});
const lights = [
	light('brightness', 'Brightness', 'How bright the whole scene is. With shadows off this sets the even, all-round light.', 20, 200, 5, '%'),
	light('warmth', 'Light warmth', 'The color of the light, from cool blue on the left to warm orange on the right.', -100, 100, 5, ''),
	light('table', 'Table brightness', 'How bright the table\'s wood is. Lower it if the table looks washed out.', 10, 150, 5, '%')
];
const exposure = light('exposure', 'Exposure', 'Overall exposure, like a camera\'s. Shown when tone mapping is on.', 20, 200, 5, '%');
const shadowLights = [
	light('shadow', 'Shadow strength', 'How dark shadows are compared with the lit areas.', 50, 300, 5, '%'),
	light('softness', 'Shadow softness', 'How blurred the edges of shadows are, from crisp to soft.', 1, 15, 1, ''),
	light('fill', 'Fill light', 'The soft all-round light that reaches piece sides and shadows. Raise it to lift dark sides without brightening the tops.', 0, 300, 5, '%'),
	light('angle', 'Light angle', 'How far the main light leans from straight overhead. A bigger angle gives longer shadows.', 0, 60, 5, '°'),
	light('direction', 'Light direction', 'Which side of the board the main light shines from. Only noticeable when the light angle is above 0°.', 0, 355, 5, '°')
];
const topLights = [
	light('point', 'Top light', 'A soft extra light above the board that brightens piece tops and the board. 0 turns it off.', 0, 40, 1, '×'),
	light('height', 'Top light height', 'How high the top light sits above the board.', 100, 1500, 5, '')
];

function resetLighting(){
	values.lighting = defaults().lighting;
	values.lightFollowsCamera = false;
	values.toneMapping = 'NoToneMapping';
}

// ---- settings files ----

function exportSettings(){
	const link = document.createElement('a');
	link.href = URL.createObjectURL(new Blob([settings.exportFile()], {type: 'application/json'}));
	link.download = 'playtak-settings.json';
	link.click();
	URL.revokeObjectURL(link.href);
}

// Replaces every setting from an exported file (any version) and reloads.
async function importSettings(event: Event){
	const input = event.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	if(!file){return;}
	if(!settings.importFile(await file.text())){
		notify('danger', 'That file is not a settings file exported from Playtak.');
		return;
	}
	location.reload();
}

function resetAllSettings(){
	if(!confirm('Put every setting back to its default? Your login, the game in progress and your uploads are kept.')){return;}
	settings.resetAll();
	location.reload();
}

// the input an event came from
const target = (event: Event) => event.target as HTMLInputElement;
</script>

<template>
	<form @submit.prevent>
		<div>
			<h4>Board Settings</h4>
			<div class="board-settings__mode" role="group" aria-label="Board mode">
				<button
					v-for="mode of (['2d', '3d'] as const)"
					:id="`board-mode-${mode}`"
					:key="mode"
					type="button"
					class="board-settings__mode-option"
					:class="{'board-settings__mode-option--active': drawer.boardMode === mode}"
					:aria-pressed="drawer.boardMode === mode"
					@click="board.setBoardMode(mode)"
				>{{ mode.toUpperCase() }}</button>
			</div>
			<div v-show="drawer.boardMode === '2d'" id="2d-settings">
				<p class="board-settings__credit">Powered by <a href="https://ptn.ninja/" target="_blank" rel="noopener noreferrer">ptn.ninja</a></p>
				<div class="display--flex flex-direction--column gap--8">
					<div>
						<label for="set-2d-theme">Theme</label>
						<StyleMenu
							button-id="set-2d-theme"
							list-id="2d-theme-options"
							:label="values.ninjaCustomTheme ? 'Custom Theme Set' : ninjaThemes.find((t) => t.id === ninjaTheme)!.name"
							:items="ninjaThemes.map((t) => ({id: t.id, elementId: t.id, name: t.name}))"
							:chosen="values.ninjaCustomTheme ? null : ninjaTheme"
							plain
							@choose="chooseNinjaTheme"
						/>
					</div>
					<div>
						<Input id="2d-custom-theme" v-model="customTheme" type="text" name="2d-custom" />
						<Button pill slim class="margin-top--8" @click.prevent="setCustomTheme">Set Custom</Button>
					</div>
					<div>
						<label>
							<input id="2d-animations-toggle" type="checkbox" :checked="values.ninjaAnimations ?? true" @change="values.ninjaAnimations = target($event).checked">
							Animations
						</label>
					</div>
					<div>
						<label>
							<input id="2d-axis-toggle" type="checkbox" :checked="values.ninjaAxisLabels ?? true" @change="values.ninjaAxisLabels = target($event).checked">
							Axis labels
						</label>
					</div>
					<div>
						<label>
							<input id="2d-axis-small-toggle" type="checkbox" :checked="values.ninjaAxisLabelsSmall ?? false" @change="values.ninjaAxisLabelsSmall = target($event).checked">
							Small axis labels
						</label>
					</div>
					<div>
						<label>
							<input id="2d-highlight-toggle" type="checkbox" :checked="values.ninjaHighlightSquares ?? true" @change="values.ninjaHighlightSquares = target($event).checked">
							Show last move highlighter
						</label>
					</div>
					<div>
						<label>
							<input id="2d-header-toggle" v-model="values.ninjaHeader" type="checkbox">
							Show game header
						</label>
					</div>
					<div>
						<label>
							<input id="2d-3d-toggle" type="checkbox" :checked="values.ninjaBoard3D ?? false" @change="values.ninjaBoard3D = target($event).checked">
							Toggle 2.5D board
						</label>
					</div>
					<div id="2d-board-3d-options" class="flex-direction--column gap--16" :style="{display: values.ninjaBoard3D ? 'flex' : 'none'}">
						<div>
							<label>
								<input id="2d-ortho" type="checkbox" :checked="values.ninjaOrthographic ?? false" @change="values.ninjaOrthographic = target($event).checked">
								Orthographic
							</label>
						</div>
						<div>
							<label>
								Perspective <br>
								<input id="2d-perspective-slider" type="range" step="1" min="1" max="10" :value="values.ninjaPerspective ?? 5" @input="values.ninjaPerspective = +target($event).value"> <span id="2d-perspective-display">{{ values.ninjaPerspective ?? 5 }}</span>
							</label>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div v-show="drawer.boardMode === '3d'" id="3d-settings" class="board-settings__3d display--flex flex-direction--column gap--8">
			<details class="board-settings__group" :open="groupOpen('pieces')" @toggle="groupToggled('pieces', $event)">
				<summary>Pieces</summary>
				<div class="board-settings__group-body">
					<div v-for="color of colors" :id="`${color}_pieces_form`" :key="color">
						{{ Color(color) }} Pieces <br>
						<StyleMenu
							:button-id="`${color}_piece_select`"
							:list-id="`${color}_piece_options`"
							:label="pieceItems(color).find((p) => p.id === pieceStyle(color))?.name ?? ''"
							:items="pieceItems(color)"
							:chosen="pieceStyle(color)"
							@choose="(id) => choosePieces(color, id)"
							@delete="board.deleteCustomPiece"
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
							<input id="piecetexture" type="file" accept="image/*" @change="board.uploadPieceTexture(target($event))">
						</label>
					</div>
					<div class="display--flex flex-direction--column gap--8">
						Custom 3D Pieces (.glb, objects named flat, wall, cap)
						<template v-for="color of colors" :key="color">
							<div :id="`custom-pieces-${color}-saved`" class="display--flex flex-wrap--wrap gap--8" :style="{display: drawer.customPiecesFiles[color] ? 'flex' : 'none', alignItems: 'center'}">
								{{ Color(color) }}: <span :id="`custom-pieces-${color}-name`">{{ drawer.customPiecesFiles[color] }}</span>
								<Button pill type="button" @click="board.removeCustomPieces(color)">Remove</Button>
							</div>
							<label :id="`custom-pieces-${color}-upload`" :style="{display: drawer.customPiecesFiles[color] ? 'none' : 'block'}">
								{{ Color(color) }}
								<input :id="`custom-pieces-${color}`" type="file" accept=".glb" @change="board.uploadCustomPieces(color, target($event))">
							</label>
						</template>
					</div>
				</div>
			</details>
			<details class="board-settings__group" :open="groupOpen('board')" @toggle="groupToggled('board', $event)">
				<summary>Board</summary>
				<div class="board-settings__group-body">
					<div v-for="color of colors" :id="`${color}_squares_form`" :key="color">
						{{ Color(color) }} Squares <br>
						<StyleMenu
							:button-id="`${color}_square_select`"
							:list-id="`${color}_square_options`"
							:label="squaresMap[squareStyle(color)].name"
							:items="squareItemsFor(color)"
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
							<Button pill type="button" style="height: 3em" @click="removeCustomOverlay">Remove Custom Overlay</Button>
						</div>
						<div id="board-overlay-form" :style="{display: drawer.customOverlay ? 'none' : 'block'}">
							<input id="board-overlay" type="file" accept="image/*" @change="board.uploadOverlay(target($event))">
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
				</div>
			</details>
			<details class="board-settings__group" :open="groupOpen('scene')" @toggle="groupToggled('scene', $event)">
				<summary>Table &amp; background</summary>
				<div class="board-settings__group-body">
					<div>
						<label>
							<input id="show-table" type="checkbox" :checked="values.showTable ?? (isMobile && dark)" @change="values.showTable = target($event).checked">
							Show table
						</label>
					</div>
					<div data-toggle="tooltip" data-placement="top" title="Examples: #000000, #ffffff, #606060">
						<label for="clearcolorbox">
							Background color
							<Input id="clearcolorbox" class="board-settings__clear-color" type="color" maxlength="7" minlength="7" :value="values.clearColor ?? themeBackground(dark)" @input="values.clearColor = target($event).value" />
						</label>
					</div>
				</div>
			</details>
			<details class="board-settings__group" :open="groupOpen('lighting')" @toggle="groupToggled('lighting', $event)">
				<summary>Lighting</summary>
				<div class="board-settings__group-body">
					<!-- lighting: name and value on one line, the slider under them. The tooltips are on the names, so they stay out of the way while dragging -->
					<div v-for="l of lights" :key="l.name" class="board-settings__light">
						<label :for="`light-${l.name}-slider`" data-toggle="tooltip" data-placement="top" :title="l.tip">{{ l.label }}</label>
						<input :id="`light-${l.name}-slider`" v-model.number="values.lighting[l.name]" type="range" :min="l.min" :max="l.max" :step="l.step">
						<span :id="`light-${l.name}-value`">{{ values.lighting[l.name] }}{{ l.unit }}</span>
					</div>
					<div class="board-settings__light">
						<label for="tone-mapping-select" data-toggle="tooltip" data-placement="top" title="How very bright areas are drawn. None lets them turn plain white; the others keep some detail and color in them.">Tone mapping</label>
						<Select id="tone-mapping-select" v-model="values.toneMapping">
							<option value="NoToneMapping">None</option>
							<option value="ACESFilmicToneMapping">Film (ACES)</option>
							<option value="AgXToneMapping">Soft (AgX)</option>
							<option value="NeutralToneMapping">Neutral</option>
						</Select>
					</div>
					<!-- three.js only applies exposure inside tone mapping -->
					<div id="exposure-row" class="board-settings__light" :hidden="values.toneMapping === 'NoToneMapping'">
						<label :for="`light-${exposure.name}-slider`" data-toggle="tooltip" data-placement="top" :title="exposure.tip">{{ exposure.label }}</label>
						<input :id="`light-${exposure.name}-slider`" v-model.number="values.lighting[exposure.name]" type="range" :min="exposure.min" :max="exposure.max" :step="exposure.step">
						<span :id="`light-${exposure.name}-value`">{{ values.lighting[exposure.name] }}{{ exposure.unit }}</span>
					</div>
					<div>
						<label data-toggle="tooltip" data-placement="top" title="Pieces cast shadows from one main light. Turn off for even lighting with no shadows, which is lighter on slow devices.">
							<input id="shadows-checkbox" v-model="values.shadows" type="checkbox">
							Shadows
						</label>
					</div>
					<!-- these only do anything with shadows on, so they are hidden when shadows are off -->
					<div id="shadow-light-settings" class="board-settings__shadow-lights" :hidden="!values.shadows">
						<div v-for="l of shadowLights" :key="l.name" class="board-settings__light">
							<label :for="`light-${l.name}-slider`" data-toggle="tooltip" data-placement="top" :title="l.tip">{{ l.label }}</label>
							<input :id="`light-${l.name}-slider`" v-model.number="values.lighting[l.name]" type="range" :min="l.min" :max="l.max" :step="l.step">
							<span :id="`light-${l.name}-value`">{{ values.lighting[l.name] }}{{ l.unit }}</span>
						</div>
						<div>
							<label data-toggle="tooltip" data-placement="top" title="Turn the main light with your view as you rotate the board, so shadows always fall the same way on screen. Direction is then measured from behind you.">
								<input id="light-follows-camera-checkbox" v-model="values.lightFollowsCamera" type="checkbox">
								Light follows camera
							</label>
						</div>
						<div v-for="l of topLights" :key="l.name" class="board-settings__light">
							<label :for="`light-${l.name}-slider`" data-toggle="tooltip" data-placement="top" :title="l.tip">{{ l.label }}</label>
							<input :id="`light-${l.name}-slider`" v-model.number="values.lighting[l.name]" type="range" :min="l.min" :max="l.max" :step="l.step">
							<span :id="`light-${l.name}-value`">{{ values.lighting[l.name] }}{{ l.unit }}</span>
						</div>
					</div>
					<div>
						<Button pill slim type="button" data-toggle="tooltip" data-placement="top" title="Put every lighting setting above back to its default." @click="resetLighting">Reset lighting</Button>
					</div>
				</div>
			</details>
			<details class="board-settings__group" :open="groupOpen('camera')" @toggle="groupToggled('camera', $event)">
				<summary>Camera &amp; moves</summary>
				<div class="board-settings__group-body">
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
				</div>
			</details>
			<details class="board-settings__group" :open="groupOpen('performance')" @toggle="groupToggled('performance', $event)">
				<summary>Performance</summary>
				<div class="board-settings__group-body">
					<div class="board-settings__light">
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
				</div>
			</details>
		</div>
	</form>
	<div class="board-settings__reset">
		<Button pill type="button" data-toggle="tooltip" data-placement="top" title="Save all your settings to a file you can share, or keep as a backup." @click="exportSettings">Export settings</Button>
		<!-- a label, so clicking it opens the file picker of the hidden input inside it -->
		<Button tag="label" pill class="margin--0 display--inline-flex align-items--center" data-toggle="tooltip" data-placement="top" title="Load settings from an exported file. Replaces all your settings, but keeps your login, the game in progress and anything you uploaded.">
			Import settings
			<input id="import-settings-input" type="file" accept=".json,application/json" hidden @change="importSettings">
		</Button>
		<Button pill type="button" data-toggle="tooltip" data-placement="top" title="Put every setting back to its default and reload. Keeps your login, the game in progress and anything you uploaded." @click="resetAllSettings">Reset all settings</Button>
	</div>
</template>

<style scoped>
/* the 2D/3D switch: in light mode a grey trough so the white active button still reads; in dark mode the
   sidebar's color, so the trough looks transparent */
.board-settings__mode {
	display: flex;
	width: 100%;
	padding: 3px;
	gap: 3px;
	border: 1px solid var(--secondary-border-color);
	border-radius: 999px;
	background-color: #d3d3d3;
}
.dark-theme .board-settings__mode {
	background-color: var(--primary-bg-color);
}
.board-settings__mode-option {
	flex: 1 1 0;
	min-width: 0;
	height: 28px;
	padding: 0;
	border: none;
	border-radius: 999px;
	background-color: transparent;
	color: #8a8a8a;
	font-size: 14px;
	font-weight: 600;
	line-height: 28px;
	cursor: pointer;
}
/* only the inactive label brightens on hover */
.board-settings__mode-option:not(.board-settings__mode-option--active):hover {
	color: #000000;
}
.dark-theme .board-settings__mode-option:not(.board-settings__mode-option--active):hover {
	color: #ffffff;
}
.board-settings__mode-option--active {
	background-color: #ffffff;
	color: #000000;
	box-shadow: 0px 1px 4px rgba(20, 20, 20, 0.06);
	cursor: default;
}
.board-settings__credit {
	margin: 2px 0 16px 0;
	font-size: 12px;
	color: #8a8a8a;
}
/* in 3D the switch is followed straight away by the settings; in 2D the credit line gives this room */
.board-settings__3d {
	margin-top: 16px;
}
.board-settings__clear-color {
	width: 95px;
	display: inline-block;
}
/* lighting: name and value on one line, the slider full width under them */
.board-settings__light {
	display: grid;
	grid-template-columns: 1fr auto;
	align-items: center;
	column-gap: 8px;
}
.board-settings__light label {
	margin: 0;
}
.board-settings__light input {
	grid-column: 1 / -1;
	grid-row: 2;
	width: 100%;
}
.board-settings__light span {
	font-variant-numeric: tabular-nums;
}
.board-settings__light select {
	width: auto;
}
/* groups that open and close */
.board-settings__group {
	border-bottom: 1px solid var(--primary-border-color);
}
.board-settings__group > summary {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 10px 0;
	font-weight: bold;
	cursor: pointer;
	list-style: none;
}
.board-settings__group > summary::-webkit-details-marker {
	display: none;
}
/* a chevron that points down when open */
.board-settings__group > summary::after {
	content: "";
	width: 8px;
	height: 8px;
	margin-right: 4px;
	border-right: 2px solid currentColor;
	border-bottom: 2px solid currentColor;
	transform: rotate(-45deg);
	transition: transform 0.15s;
}
.board-settings__group[open] > summary::after {
	transform: rotate(45deg);
}
.board-settings__group-body {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding-bottom: 12px;
}
/* the last group's bottom border already separates it */
.board-settings__reset {
	margin-top: 16px;
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}
/* the settings that belong to the Shadows checkbox, indented under it */
.board-settings__shadow-lights {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin-left: 6px;
	padding-left: 12px;
	border-left: 2px solid var(--primary-border-color);
}
</style>
