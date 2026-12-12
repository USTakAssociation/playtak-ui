<script setup lang="ts">
// The 2D board's settings: PTN Ninja's theme and display options.
import Input from '../../shared/ui/Input.vue';
import Button from '../../shared/ui/Button.vue';
import {computed, ref}from 'vue';
import {useSettingsStore}from './store.ts';
import {notify}from '../../shared/notify.ts';
import StyleMenu from './StyleMenu.vue';
import {DEFAULT_NINJA_THEME, ninjaThemes}from './styles.ts';

const values = useSettingsStore().values;
const themeItems = ninjaThemes.map((t) => ({id: t.id, elementId: t.id, name: t.name}));
const ninjaTheme = computed(() => ninjaThemes.some((t) => t.id === values.ninjaTheme) ? values.ninjaTheme : DEFAULT_NINJA_THEME);
const themeLabel = computed(() => values.ninjaCustomTheme ? 'Custom Theme Set' : ninjaThemes.find((t) => t.id === ninjaTheme.value)!.name);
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

// the input an event came from
const target = (event: Event) => event.target as HTMLInputElement;
</script>

<template>
	<div id="2d-settings">
		<p class="ninja-board-settings__credit">Powered by <a href="https://ptn.ninja/" target="_blank" rel="noopener noreferrer">ptn.ninja</a></p>
		<div class="display--flex flex-direction--column gap--8">
			<div>
				<label for="set-2d-theme">Theme</label>
				<StyleMenu
					button-id="set-2d-theme"
					list-id="2d-theme-options"
					:label="themeLabel"
					:items="themeItems"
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
</template>

<style scoped>
.ninja-board-settings__credit {
	margin: 2px 0 16px 0;
	font-size: 12px;
	color: #8a8a8a;
}
</style>
