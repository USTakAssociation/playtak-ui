<script setup lang="ts">
// The 2D board's settings: PTN Ninja's theme and display options.
import Input from '../../shared/ui/Input.vue';
import Button from '../../shared/ui/Button.vue';
import Checkbox from '../../shared/ui/Checkbox.vue';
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
			<Checkbox id="2d-animations-toggle" v-model="values.ninjaAnimations" :default="true" label="Animations" />
			<Checkbox id="2d-axis-toggle" v-model="values.ninjaAxisLabels" :default="true" label="Axis labels" />
			<Checkbox id="2d-axis-small-toggle" v-model="values.ninjaAxisLabelsSmall" label="Small axis labels" />
			<Checkbox id="2d-highlight-toggle" v-model="values.ninjaHighlightSquares" :default="true" label="Show last move highlighter" />
			<Checkbox id="2d-header-toggle" v-model="values.ninjaHeader" label="Show game header" />
			<Checkbox id="2d-3d-toggle" v-model="values.ninjaBoard3D" label="Toggle 2.5D board" />
			<div id="2d-board-3d-options" class="flex-direction--column gap--16" :style="{display: values.ninjaBoard3D ? 'flex' : 'none'}">
				<Checkbox id="2d-ortho" v-model="values.ninjaOrthographic" label="Orthographic" />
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
