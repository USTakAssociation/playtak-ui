<script setup lang="ts">
// A board settings group that opens and closes: open as last left, or, never touched, only the first.
import {computed}from 'vue';
import {useSettingsStore}from './store.ts';

const {name, title} = defineProps<{name: string; title: string}>();
const values = useSettingsStore().values;
const open = computed(() => values.settingsGroups[name] ?? name === 'pieces');

function toggled(event: Event){
	const now = (event.target as HTMLDetailsElement).open;
	if(now !== open.value){values.settingsGroups[name] = now;}
}
</script>

<template>
	<details class="settings-group" :open="open" @toggle="toggled">
		<summary>{{ title }}</summary>
		<div class="settings-group__body">
			<slot />
		</div>
	</details>
</template>

<style scoped>
.settings-group {
	border-bottom: 1px solid var(--primary-border-color);
}
.settings-group > summary {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 10px 0;
	font-weight: bold;
	cursor: pointer;
	list-style: none;
}
.settings-group > summary::-webkit-details-marker {
	display: none;
}
/* a chevron that points down when open */
.settings-group > summary::after {
	content: "";
	width: 8px;
	height: 8px;
	margin-right: 4px;
	border-right: 2px solid currentColor;
	border-bottom: 2px solid currentColor;
	transform: rotate(-45deg);
	transition: transform 0.15s;
}
.settings-group[open] > summary::after {
	transform: rotate(45deg);
}
.settings-group__body {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding-bottom: 12px;
}
/* a setting's name and value on one line, its slider or select full width under them */
.settings-group__body :deep(.settings-group__row) {
	display: grid;
	grid-template-columns: 1fr auto;
	align-items: center;
	column-gap: 8px;
}
.settings-group__body :deep(.settings-group__row label) {
	margin: 0;
}
.settings-group__body :deep(.settings-group__row input) {
	grid-column: 1 / -1;
	grid-row: 2;
	width: 100%;
}
.settings-group__body :deep(.settings-group__row span) {
	font-variant-numeric: tabular-nums;
}
.settings-group__body :deep(.settings-group__row select) {
	width: auto;
}
</style>
