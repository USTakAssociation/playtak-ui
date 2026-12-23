<script setup lang="ts">
// The drawer's board pane: the 2D/3D switch, the settings of the board in use, and the settings files.
import {ref}from 'vue';
import Button from '../../shared/ui/Button.vue';
import NinjaBoardSettings from './NinjaBoardSettings.vue';
import Board3DSettings from './Board3DSettings.vue';
import {useSettingsStore}from './store.ts';
import {drawer}from './drawer.ts';
import {setBoardMode}from '../board/boards.ts';
import {notify}from '../../shared/notify.ts';

const settings = useSettingsStore();
const importInput = ref<HTMLInputElement | null>(null);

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
					@click="setBoardMode(mode)"
				>{{ mode.toUpperCase() }}</button>
			</div>
			<NinjaBoardSettings v-show="drawer.boardMode === '2d'" />
		</div>
		<Board3DSettings v-show="drawer.boardMode === '3d'" />
	</form>
	<div class="board-settings__reset">
		<Button pill type="button" data-toggle="tooltip" data-placement="top" title="Save all your settings to a file you can share, or keep as a backup." @click="exportSettings">Export settings</Button>
		<!-- a button, not a label, so the keyboard reaches it; it opens the hidden input's file picker -->
		<Button pill type="button" data-toggle="tooltip" data-placement="top" title="Load settings from an exported file. Replaces all your settings, but keeps your login, the game in progress and anything you uploaded." @click="importInput?.click()">Import settings</Button>
		<input id="import-settings-input" ref="importInput" type="file" accept=".json,application/json" hidden @change="importSettings">
		<Button pill type="button" data-toggle="tooltip" data-placement="top" title="Put every setting back to its default and reload. Keeps your login, the game in progress and anything you uploaded." @click="resetAllSettings">Reset all settings</Button>
	</div>
</template>

<style scoped>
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
.board-settings__reset {
	margin-top: 16px;
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}
</style>
