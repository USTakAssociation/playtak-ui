<script setup lang="ts">
// The tabs that show and hide the game panel and chat, and the chat panel's frame at the chosen width.
// The old scripts' boards make room for what is shown, reading #rmenu, #cmenu and #settings-drawer.
import {watch}from 'vue';
import ArrowIcon from '../../shared/icons/ArrowIcon.vue';
import {usePanelsStore}from './panels.ts';
import {useSettingsStore}from '../settings/store.ts';

const panels = usePanelsStore();
const settings = useSettingsStore();
// the chat's width inside its padding and border
const EDGES = 12;

// game-interface.js, once the DOM shows the change
const legacy = window as unknown as {adjustBoardWidth?: () => void};
watch(() => [panels.notation, panels.chat, panels.settingsOpen, settings.values.chatWidth], () => legacy.adjustBoardWidth?.(), {flush: 'post'});
</script>

<template>
	<Teleport to="#floating">
		<div
			id="notation-toggle-text"
			class="toggle-wrapper notation-toggle flex flex-align-center"
			:style="{left: panels.notation ? '200px' : '0px'}"
			data-toggle="tooltip" data-placement="auto" title="Click to show/hide notation"
			@click="panels.notation = !panels.notation"
		>
			<ArrowIcon id="notation-arrow" :class="{'rotate-arrow': panels.notation}" />
		</div>
	</Teleport>
	<Teleport to="#chat">
		<div
			id="chat-toggle-button"
			class="toggle-wrapper chat-toggle flex flex-align-center"
			:style="{right: panels.chat ? `${settings.values.chatWidth + EDGES}px` : '0px'}"
			data-toggle="tooltip" data-placement="auto" title="Click to show/hide chat"
			@click="panels.chat = !panels.chat"
		>
			<ArrowIcon id="chat-arrow" :class="{'rotate-arrow': !panels.chat}" />
		</div>
		<!-- chat: src/features/chat/ChatPanel.vue -->
		<div id="cmenu" class="flex flex-column" :hidden="!panels.chat" :style="{width: `${settings.values.chatWidth + EDGES}px`}"></div>
	</Teleport>
</template>
