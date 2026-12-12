<script setup lang="ts">
// The chat panel: rooms, messages, the input, and the player-name menu. Drawn into #chat-drawer.
import Input from '../../shared/ui/Input.vue';
import Button from '../../shared/ui/Button.vue';
import {nextTick, ref, watch}from 'vue';
import Menu from '../../shared/ui/Menu.vue';
import SidePanel from '../../shared/ui/SidePanel.vue';
import {usePanelsStore}from '../layout/panels.ts';
import {useChatStore, type Room}from './store.ts';
import {useSettingsStore}from '../settings/store.ts';
import {onFormatKey, onPasteLink}from './hotkeys.ts';

const chat = useChatStore();
const settings = useSettingsStore();
const panels = usePanelsStore();
// the chat's padding and border, outside chatWidth
const EDGES = 12;
const bodies = ref<HTMLElement>();
const box = ref<{$el: HTMLInputElement}>();
// a Button: its element is $el
const sendButton = ref<{$el: HTMLButtonElement}>();
const nameMenu = ref<InstanceType<typeof Menu>>();
const items = ref<{label: string; action: () => void}[]>([]);

// the newest line in view after every change, as the old chat did
watch(() => chat.revision, async() => {
	await nextTick();
	if(bodies.value){bodies.value.scrollTop = bodies.value.scrollHeight;}
});

function send(){
	chat.send(box.value!.$el.value);
	box.value!.$el.value = '';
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
	<div id="chat">
		<SidePanel
			id="chat-drawer" v-model="panels.chat" side="right" :width="settings.values.chatWidth + EDGES" class="flex flex-column"
			:style="{width: `${settings.values.chatWidth + EDGES}px`}"
			:tab="{id: 'chat-toggle-button', arrowId: 'chat-arrow', title: 'Click to show/hide chat'}"
		>
			<div>
				<Button variant="primary" pill slim class="margin-bottom--8 flex flex-align-center flex-center" href="https://discord.gg/2xEt42X" target="_blank" rel="noopener noreferrer">
					<!-- Apache Icon https://www.svgrepo.com/svg/504277/discord -->
					<svg class="margin-right--8" viewBox="0 0 192 192" fill="none">
						<g fill="none" stroke="white">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="12" d="m68 138-8 16c-10.19-4.246-20.742-8.492-31.96-15.8-3.912-2.549-6.284-6.88-6.378-11.548-.488-23.964 5.134-48.056 19.369-73.528 1.863-3.334 4.967-5.778 8.567-7.056C58.186 43.02 64.016 40.664 74 39l6 11s6-2 16-2 16 2 16 2l6-11c9.984 1.664 15.814 4.02 24.402 7.068 3.6 1.278 6.704 3.722 8.567 7.056 14.235 25.472 19.857 49.564 19.37 73.528-.095 4.668-2.467 8.999-6.379 11.548-11.218 7.308-21.769 11.554-31.96 15.8l-8-16m-68-8s20 10 40 10 40-10 40-10" />
							<ellipse cx="71" cy="101" rx="13" ry="15" fill="white" />
							<ellipse cx="121" cy="101" rx="13" ry="15" fill="white" />
						</g>
					</svg>
					Find Players
				</Button>
			</div>
			<div id="roomslist">
				<div
					v-for="room in rooms()" :key="room.id"
					class="roomheader flex flex-space-between flex-align-center"
					:class="{selected: room.id === chat.current, newmessages: room.unread}"
					@click="chat.selectRoom(room.id)"
				>
					<b v-if="room.kind === 'global'">Global</b>
					<b v-else-if="room.kind === 'admin'">Moderate Tak</b>
					<b v-else-if="room.kind === 'priv'">{{ room.name }}</b>
					<div v-else-if="players(room).length === 2"><b>{{ players(room)[0] }}</b> vs <b>{{ players(room)[1] }}</b></div>
					<template v-else>{{ room.name }}</template>
					<button v-if="room.kind !== 'global'" class="chatclose" @click.stop="chat.closeRoom(room.id)">
						<svg class="navicon-20" viewBox="0 0 24 24" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M19.207 6.207a1 1 0 0 0-1.414-1.414L12 10.586 6.207 4.793a1 1 0 0 0-1.414 1.414L10.586 12l-5.793 5.793a1 1 0 1 0 1.414 1.414L12 13.414l5.793 5.793a1 1 0 0 0 1.414-1.414L13.414 12l5.793-5.793z" /></svg>
					</button>
					<div v-if="room.unread" class="chat-bubble"></div>
				</div>
			</div>
			<div id="room_divs" ref="bodies">
				<div v-for="room in chat.rooms" :key="room.id" class="roombody" :class="{selected: room.id === chat.current}">
					<template v-for="(entry, i) in room.entries" :key="i">
						<div v-if="entry.kind === 'time'" class="chattime" :hidden="settings.values.hideChatTimes">{{ entry.text }}</div>
						<div v-else-if="entry.kind === 'move'" class="chat-move-marker">{{ entry.text }}</div>
						<hr v-else-if="entry.kind === 'separator'" class="chat-game-separator">
						<template v-else><span class="chatname context-player" @click="openMenu($event, entry.name)">{{ entry.name }}:</span> <span class="chattext" v-html="entry.html"></span><br></template>
					</template>
				</div>
			</div>
			<div id="chatwrite">
				<form role="form" autocomplete="off" @submit.prevent="send">
					<Input id="chat-me" ref="box" type="text" @keydown="onFormatKey" @paste="onPasteLink" />
					<div>
						<Button pill slim v-show="!settings.values.hideSendButton" id="send-button" ref="sendButton" type="submit" class="fullw margin-top--8 flex flex-align-center flex-center">
							<!-- PD Icon https://www.svgrepo.com/svg/502827/send-2 -->
							<svg class="navicon-20 margin-right--8 fill-primary" viewBox="0 0 24 24" fill="none">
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
