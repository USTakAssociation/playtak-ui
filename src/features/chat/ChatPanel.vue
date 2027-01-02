<script setup lang="ts">
// The chat panel: rooms, messages, the input, and the player-name menu. Drawn into #chat-drawer.
import Input from '../../shared/ui/Input.vue';
import Button from '../../shared/ui/Button.vue';
import {ref, watch, useTemplateRef}from 'vue';
import Menu from '../../shared/ui/Menu.vue';
import SidePanel from '../../shared/ui/SidePanel.vue';
import {usePanelsStore}from '../layout/panels.ts';
import {useChatStore, type Room}from './store.ts';
import {useSettingsStore}from '../settings/store.ts';
import {onFormatKey, onPasteLink}from './hotkeys.ts';
import CloseIcon from '../../shared/icons/CloseIcon.vue';
import DiscordIcon from '../../shared/icons/DiscordIcon.vue';

const chat = useChatStore();
const settings = useSettingsStore();
const panels = usePanelsStore();
// the chat's padding and border, outside chatWidth
const EDGES = 12;
const bodies = useTemplateRef<HTMLElement>('bodies');
// the message being written
const draft = ref('');
// a Button: its element is $el
const sendButton = useTemplateRef<{$el: HTMLButtonElement}>('sendButton');
const nameMenu = useTemplateRef<InstanceType<typeof Menu>>('nameMenu');
const items = ref<{label: string; action: () => void}[]>([]);

// the newest line in view after every change, as the old chat did
watch(() => chat.revision, () => {
	if(bodies.value){bodies.value.scrollTop = bodies.value.scrollHeight;}
}, {flush: 'post'});

function send(){
	chat.send(draft.value);
	draft.value = '';
	// so the button does not keep its pressed look after a click
	sendButton.value?.$el.blur();
}

function openMenu(e: MouseEvent, name: string){
	const pastGames = {label: 'Past Games', action: () => {
		window.open(`https://www.playtak.com/games/search?player_white=${name.replace(/[^a-zA-Z0-9_]/g, '')}&mirror=true`);
	}};
	// no chatting with or challenging yourself, but your games are worth a look
	items.value = chat.isMe(name) ? [pastGames] : [
		{label: 'Private chat', action: () => {
			chat.createRoom(`priv-${name}`);
			chat.selectRoom(`priv-${name}`);
		}},
		{label: 'Challenge', action: () => chat.challenge(name)},
		pastGames
	];
	nameMenu.value!.toggle(e);
}

const rooms = () => chat.order.map((id) => chat.room(id)!);
const players = (room: Room) => room.kind === 'room' ? room.name.split('-') : [];
</script>

<template>
	<div id="chat" class="chat">
		<SidePanel
			id="chat-drawer" v-model="panels.chat" side="right" :width="settings.values.chatWidth + EDGES" class="chat__drawer display--flex flex-direction--column"
			:style="{width: `${settings.values.chatWidth + EDGES}px`}"
			:tab="{id: 'chat-toggle-button', arrowId: 'chat-arrow', title: 'Click to show/hide chat'}"
		>
			<div>
				<Button variant="primary" pill slim class="margin-bottom--8 display--flex align-items--center justify-content--center" href="https://discord.gg/2xEt42X" target="_blank" rel="noopener noreferrer">
					<DiscordIcon class="margin-right--8" />
					Find Players
				</Button>
			</div>
			<div id="roomslist">
				<div
					v-for="room in rooms()" :key="room.id"
					class="chat__room display--flex justify-content--space-between align-items--center"
					:class="{'chat__room--selected': room.id === chat.current, 'chat__room--unread': room.unread}"
					@click="chat.selectRoom(room.id)"
				>
					<b v-if="room.kind === 'global'">Global</b>
					<b v-else-if="room.kind === 'admin'">Moderate Tak</b>
					<b v-else-if="room.kind === 'priv'">{{ room.name }}</b>
					<div v-else-if="players(room).length === 2"><b>{{ players(room)[0] }}</b> vs <b>{{ players(room)[1] }}</b></div>
					<template v-else>{{ room.name }}</template>
					<button v-if="room.kind !== 'global'" class="chat__close" @click.stop="chat.closeRoom(room.id)">
						<CloseIcon class="size--20" fill="none" />
					</button>
					<div v-if="room.unread" class="chat__unread"></div>
				</div>
			</div>
			<div id="room_divs" ref="bodies" class="chat__bodies">
				<div v-for="room in chat.rooms" :key="room.id" class="chat__body" :class="{'chat__body--selected': room.id === chat.current}">
					<template v-for="(entry, i) in room.entries" :key="i">
						<div v-if="entry.kind === 'time'" class="chat__time" :hidden="settings.values.hideChatTimes">{{ entry.text }}</div>
						<div v-else-if="entry.kind === 'move'" class="chat__move">{{ entry.text }}</div>
						<hr v-else-if="entry.kind === 'separator'" class="chat__separator">
						<template v-else><span class="chat__name" @click="openMenu($event, entry.name)">{{ entry.name }}:</span> <span class="chat__text" v-html="entry.html"></span><br></template>
					</template>
				</div>
			</div>
			<div id="chatwrite">
				<form role="form" autocomplete="off" @submit.prevent="send">
					<Input id="chat-me" v-model="draft" type="text" @keydown="onFormatKey" @paste="onPasteLink" />
					<div>
						<Button pill slim v-show="!settings.values.hideSendButton" id="send-button" ref="sendButton" type="submit" class="width--100 margin-top--8 display--flex align-items--center justify-content--center">
							<!-- PD Icon https://www.svgrepo.com/svg/502827/send-2 -->
							<svg class="size--20 margin-right--8 fill--primary" viewBox="0 0 24 24" fill="none">
								<g fill="none" stroke="var(--primary-fill-color)">
									<path d="M20 4L3 9.31372L10.5 13.5M20 4L14.5 21L10.5 13.5M20 4L10.5 13.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
								</g>
							</svg>
							Send
						</Button>
					</div>
				</form>
			</div>
		</SidePanel>
	</div>
	<!-- on the page, as the chat panel clips what overflows it -->
	<Teleport to="body">
		<Menu ref="nameMenu" tag="ul" role="menu">
			<li v-for="item in items" :key="item.label" role="none">
				<button type="button" class="dropdown-item" role="menuitem" @click="item.action()">{{ item.label }}</button>
			</li>
		</Menu>
	</Teleport>
</template>

<style scoped>
.chat {
	position: fixed;
	right: 0px;
	top: 36px;
	bottom: 0px;
	z-index: 10;
}
/* the SidePanel's own element, so not this component's */
.chat :deep(.chat__drawer) {
	border: 1px solid var(--primary-border-color);
	padding: 5px;
	text-align: left;
	overflow: hidden;
	background-color: var(--secondary-bg-color);
	top: 0;
	bottom: 0;
	right: 0;
	position: absolute;
	width: 180px;
	user-select: text;
}
.chat__bodies {
	flex: 1;
	overflow: auto;
}
.chat__room {
	cursor: pointer;
	padding: 4px 8px;
	border: 1px solid var(--primary-border-color);
	border-radius: 30px;
	background-color: var(--primary-bg-color);
	word-wrap: break-word;
	margin-bottom: 2px;
}
.chat__room--selected {
	background-color: var(--highlight-bg-color);
}
.chat__unread {
	position: absolute;
	background-color: var(--alert-color);
	width: 15px;
	height: 15px;
	border-radius: 13px;
	margin-top: -8px;
	left: 0px;
}
.chat__close {
	border: none;
	background: none;
	text-align: center;
	line-height: 0px;
	color: var(--primary-font-color);
	font-size: 16px;
	font-weight: bold;
	padding: 0;
}
.chat__body {
	display: none;
	padding: 3px;
	word-wrap: break-word;
}
.chat__body--selected {
	display: block;
}
.chat__name {
	font-weight: bold;
	cursor: pointer;
}
.chat__time {
	text-align: center;
	font-size: 0.75em;
	opacity: 0.6;
	margin: 2px 0;
	padding-top: 2px;
}
.chat__time[hidden] {
	display: none !important;
}
.chat__move {
	display: flex;
	align-items: center;
	justify-content: center;
	text-align: center;
	font-size: 0.75em;
	opacity: 0.6;
	margin: 2px 0;
	padding-top: 2px;
	white-space: nowrap;
	overflow: hidden;
}
.chat__move::before,
.chat__move::after {
	content: '';
	flex: 1;
	border-bottom: 1px solid currentColor;
	opacity: 0.4;
}
.chat__move::before {
	margin-right: 0.5em;
}
.chat__move::after {
	margin-left: 0.5em;
}
.chat__separator {
	border: none;
	border-top: 1px solid currentColor;
	margin: 6px 0;
	opacity: 0.4;
}
/* the message's own markup, from v-html */
.chat__text :deep(code) {
	background: rgba(128,128,128,0.2);
	padding: 1px 3px;
	border-radius: 3px;
	font-size: 0.9em;
}
</style>
