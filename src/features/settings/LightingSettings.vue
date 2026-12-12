<script setup lang="ts">
// The 3D board's lighting: brightness and warmth, tone mapping, shadows and the top light.
import Select from '../../shared/ui/Select.vue';
import Button from '../../shared/ui/Button.vue';
import SettingsGroup from './SettingsGroup.vue';
import {useSettingsStore}from './store.ts';
import {defaults, type LightName}from './schema.ts';

const values = useSettingsStore().values;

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
</script>

<template>
	<SettingsGroup name="lighting" title="Lighting">
		<!-- lighting: name and value on one line, the slider under them. The tooltips are on the names, so they stay out of the way while dragging -->
		<div v-for="l of lights" :key="l.name" class="settings-group__row">
			<label :for="`light-${l.name}-slider`" data-toggle="tooltip" data-placement="top" :title="l.tip">{{ l.label }}</label>
			<input :id="`light-${l.name}-slider`" v-model.number="values.lighting[l.name]" type="range" :min="l.min" :max="l.max" :step="l.step">
			<span :id="`light-${l.name}-value`">{{ values.lighting[l.name] }}{{ l.unit }}</span>
		</div>
		<div class="settings-group__row">
			<label for="tone-mapping-select" data-toggle="tooltip" data-placement="top" title="How very bright areas are drawn. None lets them turn plain white; the others keep some detail and color in them.">Tone mapping</label>
			<Select id="tone-mapping-select" v-model="values.toneMapping">
				<option value="NoToneMapping">None</option>
				<option value="ACESFilmicToneMapping">Film (ACES)</option>
				<option value="AgXToneMapping">Soft (AgX)</option>
				<option value="NeutralToneMapping">Neutral</option>
			</Select>
		</div>
		<!-- three.js only applies exposure inside tone mapping -->
		<div id="exposure-row" class="settings-group__row" :hidden="values.toneMapping === 'NoToneMapping'">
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
		<div id="shadow-light-settings" class="lighting-settings__shadow-lights" :hidden="!values.shadows">
			<div v-for="l of shadowLights" :key="l.name" class="settings-group__row">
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
			<div v-for="l of topLights" :key="l.name" class="settings-group__row">
				<label :for="`light-${l.name}-slider`" data-toggle="tooltip" data-placement="top" :title="l.tip">{{ l.label }}</label>
				<input :id="`light-${l.name}-slider`" v-model.number="values.lighting[l.name]" type="range" :min="l.min" :max="l.max" :step="l.step">
				<span :id="`light-${l.name}-value`">{{ values.lighting[l.name] }}{{ l.unit }}</span>
			</div>
		</div>
		<div>
			<Button pill slim type="button" data-toggle="tooltip" data-placement="top" title="Put every lighting setting above back to its default." @click="resetLighting">Reset lighting</Button>
		</div>
	</SettingsGroup>
</template>

<style scoped>
/* the settings that belong to the Shadows checkbox, indented under it */
.lighting-settings__shadow-lights {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin-left: 6px;
	padding-left: 12px;
	border-left: 2px solid var(--primary-border-color);
}
</style>
