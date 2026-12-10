<script setup lang="ts">
// The settings drawer: board, interface and account tabs. Drawn into the old page's #settings-drawer,
// which the old scripts still show, hide and measure.
import {computed, ref}from 'vue';
import {useSettingsStore}from './store.ts';
import {board}from './drawer.ts';
import {isMobileUserAgent}from './styles.ts';
import BoardSettings from './BoardSettings.vue';

const values = useSettingsStore().values;
const tab = ref<'board' | 'interface' | 'account'>('board');
const isMobile = isMobileUserAgent();
const dark = computed(() => (values.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
const password = ref({current: '', next: '', retyped: ''});
const checked = (event: Event) => (event.target as HTMLInputElement).checked;
</script>

<template>
	<Teleport to="#settings-drawer">
		<div class="settings-header">
			<div class="flex flex-space-between">
				<h4 class="padding-left--8">Settings</h4>
				<button class="btn btn-link" aria-label="Close settings" @click="board.close()">
					<!-- MLP Icon https://www.svgrepo.com/svg/503004/close -->
					<svg class="fill-primary">
						<path fill-rule="evenodd" clip-rule="evenodd" d="M19.207 6.207a1 1 0 0 0-1.414-1.414L12 10.586 6.207 4.793a1 1 0 0 0-1.414 1.414L10.586 12l-5.793 5.793a1 1 0 1 0 1.414 1.414L12 13.414l5.793 5.793a1 1 0 0 0 1.414-1.414L13.414 12l5.793-5.793z" />
					</svg>
				</button>
			</div>
			<ul class="nav nav-tabs" role="tablist">
				<li class="nav-item" role="presentation" data-toggle="tooltip" data-placement="top" title="Board and pieces styling">
					<a href="#board" class="nav-link" :class="{active: tab === 'board'}" role="tab" :aria-selected="tab === 'board'" aria-label="Board" @click.prevent="tab = 'board'">
						<!-- PD Icon https://www.svgrepo.com/svg/511661/chess-1218 -->
						<svg class="fill-primary" viewBox="0 0 20 20">
							<g stroke-width="1" fill-rule="evenodd">
								<g transform="translate(-220.000000, -2719.000000)">
									<g transform="translate(56.000000, 160.000000)">
										<path d="M174,2573 L178,2573 L178,2569 L174,2569 L174,2573 Z M170,2569 L174,2569 L174,2565 L170,2565 L170,2569 Z M182,2565 L178,2565 L178,2569 L182,2569 L182,2573 L178,2573 L178,2577 L174,2577 L174,2573 L170,2573 L170,2577 L167,2577 C166.448,2577 166,2576.657 166,2576.105 L166,2573 L170,2573 L170,2569 L166,2569 L166,2565 L170,2565 L170,2561 L174,2561 L174,2565 L178,2565 L178,2561 L181,2561 C181.552,2561 182,2561.552 182,2562.105 L182,2565 Z M182,2559 L166,2559 C164.895,2559 164,2559.895 164,2561 L164,2577 C164,2578.104 164.895,2579 166,2579 L182,2579 C183.105,2579 184,2578.104 184,2577 L184,2561 C184,2559.895 183.105,2559 182,2559 L182,2559 Z" />
									</g>
								</g>
							</g>
						</svg>
					</a>
				</li>
				<li class="nav-item" role="presentation" data-toggle="tooltip" data-placement="top" title="Interface settings">
					<a href="#interface" class="nav-link" :class="{active: tab === 'interface'}" role="tab" :aria-selected="tab === 'interface'" aria-label="Interface" @click.prevent="tab = 'interface'">
						<!-- MIT Icon https://www.svgrepo.com/svg/348314/controls-alt -->
						<svg class="stroke-primary" viewBox="0 0 24 24" fill="none">
							<g stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
								<circle cx="9" cy="6" r="2" fill="none" />
								<path d="M4 6H7" />
								<path d="M11 6H20" />
								<circle cx="9" cy="18" r="2" fill="none" />
								<path d="M4 18H7" />
								<path d="M11 18H20" />
								<circle cx="15" cy="12" r="2" fill="none" />
								<path d="M4 12H13" />
								<path d="M17 12L20 12" />
							</g>
						</svg>
					</a>
				</li>
				<li class="nav-item" role="presentation" data-toggle="tooltip" data-placement="top" title="Account settings">
					<a href="#account" class="nav-link" :class="{active: tab === 'account'}" role="tab" :aria-selected="tab === 'account'" aria-label="Account" @click.prevent="tab = 'account'">
						<!-- PD Icon https://www.svgrepo.com/svg/502786/password-2 -->
						<svg class="stroke-primary" viewBox="0 0 24 24" fill="none">
							<g fill="none">
								<path d="M21 8.5V6C21 4.89543 20.1046 4 19 4H5C3.89543 4 3 4.89543 3 6V11C3 12.1046 3.89543 13 5 13H10.875M19 14V12C19 10.8954 18.1046 10 17 10C15.8954 10 15 10.8954 15 12V14M14 20H20C20.5523 20 21 19.5523 21 19V15C21 14.4477 20.5523 14 20 14H14C13.4477 14 13 14.4477 13 15V19C13 19.5523 13.4477 20 14 20Z" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
								<circle cx="7.5" cy="8.5" r="1.5" />
								<circle cx="12" cy="8.5" r="1.5" />
							</g>
						</svg>
					</a>
				</li>
			</ul>
		</div>
		<div style="height: 90px"></div>
		<div class="tab-content clearfix">
			<div id="board" class="tab-pane fade settings-pane" :class="{'show active': tab === 'board'}" role="tabpanel">
				<BoardSettings />
			</div>
			<div id="interface" class="tab-pane fade settings-pane" :class="{'show active': tab === 'interface'}" role="tabpanel">
				<h4>Interface</h4>
				<form class="flex flex-column gap--8" @submit.prevent>
					<div data-toggle="tooltip" data-placement="top" title="When the page loads display the events/landing page">
						<label>
							<input id="show-landing" type="checkbox" :checked="!values.hideLanding" @change="values.hideLanding = !checked($event)">
							Always show the landing/events page.
						</label>
					</div>
					<div>
						<label>
							<input id="dark-mode" type="checkbox" :checked="dark" @change="values.theme = checked($event) ? 'dark' : 'light'">
							Dark mode
						</label>
					</div>
					<div>
						<label>
							<input id="hide-chat-time" v-model="values.hideChatTimes" type="checkbox">
							Hide chat timestamps
						</label>
					</div>
					<div>
						<label>
							<input id="hide-send-checkbox" v-model="values.hideSendButton" type="checkbox">
							Hide 'Send' button
						</label>
					</div>
					<div>
						<label>
							Chat size <br>
							<input id="chat-size-slider" v-model.number="values.chatWidth" type="range" step="2" min="100" max="500"> <span id="chat-size-display">{{ values.chatWidth }}</span>
						</label>
					</div>
					<div data-toggle="tooltip" data-placement="top" title="Enable help texts like these">
						<label>
							<input id="hover-checkbox" type="checkbox" :checked="values.hoverText ?? !isMobile" @change="values.hoverText = checked($event)">
							Help texts
						</label>
					</div>
				</form>
			</div>
			<div id="account" class="tab-pane fade settings-pane" :class="{'show active': tab === 'account'}" role="tabpanel">
				<form @submit.prevent="board.changePassword(password.current, password.next, password.retyped)">
					<h4>Change Password</h4>
					<br>
					<div class="form-group">
						<label>
							Current password:
							<input id="cur-pwd" v-model="password.current" type="password" class="form-control" autocomplete="current-password">
						</label>
					</div>
					<div class="form-group">
						<label>
							New password:
							<input id="new-pwd" v-model="password.next" type="password" class="form-control" autocomplete="new-password">
						</label>
					</div>
					<div class="form-group">
						<label>
							Retype new password:
							<input id="retype-new-pwd" v-model="password.retyped" type="password" class="form-control" autocomplete="new-password">
						</label>
					</div>
					<button type="submit" class="btn btn-primary">Change Password</button>
				</form>
			</div>
		</div>
	</Teleport>
</template>
