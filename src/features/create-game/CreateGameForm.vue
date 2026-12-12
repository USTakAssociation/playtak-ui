<script setup lang="ts">
// The New Game dialog's seek: a game for others to accept, from presets or your own rules.
import Input from '../../shared/ui/Input.vue';
import Field from '../../shared/ui/Field.vue';
import Select from '../../shared/ui/Select.vue';
import Button from '../../shared/ui/Button.vue';
import {ref, useTemplateRef}from 'vue';
import {hideDialog}from '../../shared/ui/dialogs.ts';
import {notify}from '../../shared/notify.ts';
import {server}from '../game/server.ts';
import {choosePreset, chooseSize, form, resetForm, restoreForm, seekFromForm}from './form.ts';
import {useGameStore}from '../game/store.ts';

const game = useGameStore();
const removeSeek = () => server.removeseek();

restoreForm();
const formElement = useTemplateRef<HTMLFormElement>('formElement');
// a preset sets everything but your color and the opponent
const locked = () => form.preset !== 'none';

function create(){
	if(server.newSeek){return;}
	if(!formElement.value!.reportValidity()){
		notify('danger', 'Please fill in all required fields before creating a seek.');
		return;
	}
	server.seek(seekFromForm());
}

// the advanced options, shut until asked for
const advanced = ref(false);
</script>

<template>
	<div>
		<form id="create-game-form" ref="formElement" role="form">
			<div class="row">
				<div class="col-sm-6">
					<!-- opponent -->
					<Field label="Opponent" for="opname"
						data-toggle="tooltip" data-placement="bottom" title="Enter the name of another player to allow only that player to join">
						<Input id="opname" v-model="form.opponent" type="text" :required="locked()" />
					</Field>

				</div>
				<div class="col-sm-6">
					<!-- preset -->
					 <Field label="Presets" for="preset">
						<Select id="preset" :model-value="form.preset" @update:model-value="choosePreset">
							<option value="none">None</option>
							<option value="beginner">Beginner Tournament</option>
							<option value="intermediate">Intermediate Tournament</option>
							<option value="league">PlayTak League</option>
							<option value="7_open">7s Tournament</option>
							<option value="7_blitz">Will's 7s Blitz Tournament</option>
							<option value="trans-atlan">Trans-AtlanTAK</option>
							<option value="tak-open">Championship</option>
							<option value="mentee">Mentee Tournament</option>
							<option value="tiebreaker-blitz">Tiebreaker Blitz</option>
						</Select>
					</Field>
				</div>
			</div>
			<div class="row">
				<div class="col-sm-6">
					<!-- color select -->
					<Field label="My Color" for="colorselect" data-toggle="tooltip" data-placement="bottom" title="Select your color, white will move first">
						<Select id="colorselect" v-model="form.color">
							<option value="A">Random</option>
							<option value="W">White</option>
							<option value="B">Black</option>
						</Select>
					</Field>
				</div>
				<div class="col-sm-6">
					<!-- game type -->
					<Field label="Game type" for="gametype"
						data-toggle="tooltip" data-placement="bottom" title="Game type - Tournament games will be marked as such in the database, they also allow greater time to reconnect if a player is disconnected during the game. Unrated games do not count towards the players' rating">
						<Select id="gametype" v-model="form.type" :disabled="locked()">
							<option value="0">Normal</option>
							<option value="1">Tournament</option>
							<option value="2">Unrated</option>
						</Select>
					</Field>
				</div>
			</div>
			<div class="row">
				<div class="col-sm-6">
					<!-- board size -->
					<Field label="Board Size" for="boardsize">
						<Select id="boardsize" :model-value="form.size" :disabled="locked()" @update:model-value="chooseSize">
							<option value="3">3x3</option>
							<option value="4">4x4</option>
							<option value="5">5x5</option>
							<option value="6">6x6</option>
							<option value="7">7x7</option>
							<option value="8">8x8</option>
						</Select>
					</Field>
				</div>
				<div class="col-sm-6">
					<!-- komi -->
					<Field label="Komi" for="komiselect"
						data-toggle="tooltip" data-placement="bottom" title="Komi - If the game ends without a road, black will get this number on top of their flat count when the winner is determined. 2 is the generally agreed-upon value">
						<Select id="komiselect" v-model="form.komi" :disabled="locked()">
							<option value="0">0</option>
							<option value="1">&frac12;</option>
							<option value="2">1</option>
							<option value="3">1&frac12;</option>
							<option value="4">2</option>
							<option value="5">2&frac12;</option>
							<option value="6">3</option>
							<option value="7">3&frac12;</option>
							<option value="8">4</option>
						</Select>
					</Field>
				</div>
			</div>
			<div class="row">
				<div class="col-sm-6">
					<!-- time -->
					<Field label="Time (minutes per player)" for="timeselect">
						<Select id="timeselect" v-model="form.time" :disabled="locked()">
							<option value="60">1</option>
							<option value="120">2</option>
							<option value="180">3</option>
							<option value="300">5</option>
							<option value="420">7</option>
							<option value="600">10</option>
							<option value="900">15</option>
							<option value="1200">20</option>
							<option value="1800">30</option>
							<option value="2700">45</option>
							<option value="3600">60</option>
							<option value="5400">90</option>
							<option value="7200">120</option>
							<option value="10800">180</option>
						</Select>
					</Field>
				</div>
				<div class="col-sm-6">
					<!-- time inc -->
					<Field label="Increment (seconds)" for="incselect" data-toggle="tooltip" data-placement="bottom" data-html="true" title="The increment is the time added to your clock after each move.<br><br><b>n</b> = the current move number. Pick <b>n</b> to make the increment grow each move: move&nbsp;1 = +1s, move&nbsp;2 = +2s, move&nbsp;3 = +3s&hellip; <b>2n</b> doubles it (+2s, +4s, +6s&hellip;).<br><br>A fixed number like <b>20</b> adds the same amount every move.">
						<Select id="incselect" v-model="form.increment" :disabled="locked()">
							<option value="0">0</option>
							<option value="1">1</option>
							<option value="2">2</option>
							<option value="3">3</option>
							<option value="5">5</option>
							<option value="7">7</option>
							<option value="10">10</option>
							<option value="15">15</option>
							<option value="20">20</option>
							<option value="30">30</option>
							<option value="45">45</option>
							<option value="60">60</option>
							<option value="90">90</option>
							<option value="120">120</option>
							<option value="180">180</option>
							<option value="1*n">n</option>
							<option value="2*n">2n</option>
						</Select>
					</Field>
				</div>
			</div>
			<div class="row">
				<div class="col-sm-6">
					<!-- opening -->
					<Field label="Opening" for="openingselect"
						data-toggle="tooltip" data-placement="bottom" title="Opening - Single Swap: each player's first move places one of the opponent's flats. Double Black Stack: White's first move instead places a stack of two black flats.">
						<Select id="openingselect" v-model="form.opening" :disabled="locked()">
							<option value="swap">Single Swap</option>
							<option value="double black stack">Double Black Stack</option>
						</Select>
					</Field>
				</div>
			</div>
			<div class="accordion" id="accordionExample">
				<div class="card">
					<div class="card-header" id="headingOne">
						<h2 class="margin--0">
							<Button variant="link" class="btn-block text-align--left create-game-form__advanced" type="button" :aria-expanded="advanced" aria-controls="collapseOne" @click="advanced = !advanced">
								<!-- PD Icon https://www.svgrepo.com/svg/511422/arrow-right-336 -->
								<svg class="vertical-align--middle create-game-form__chevron fill--primary size--15" viewBox="-4.5 0 20 20">
									<g stroke-width="2" fill-rule="evenodd">
										<g transform="translate(-305.000000, -6679.000000)">
											<g transform="translate(56.000000, 160.000000)">
												<path d="M249.365851,6538.70769 L249.365851,6538.70769 C249.770764,6539.09744 250.426289,6539.09744 250.830166,6538.70769 L259.393407,6530.44413 C260.202198,6529.66364 260.202198,6528.39747 259.393407,6527.61699 L250.768031,6519.29246 C250.367261,6518.90671 249.720021,6518.90172 249.314072,6519.28247 L249.314072,6519.28247 C248.899839,6519.67121 248.894661,6520.31179 249.302681,6520.70653 L257.196934,6528.32352 C257.601847,6528.71426 257.601847,6529.34685 257.196934,6529.73759 L249.365851,6537.29462 C248.960938,6537.68437 248.960938,6538.31795 249.365851,6538.70769" ></path>
											</g>
										</g>
									</g>
								</svg>
								Advanced Options
							</Button>
						</h2>
					</div>
					<div id="collapseOne" class="collapse" :class="{show: advanced}" aria-labelledby="headingOne">
						<div class="card-body">
							<div class="row">
								<div class="col-sm-6">
									<!-- extra time trigger move -->
									<Field label="Extra Time Trigger Move" for="triggerMove">
										<Select id="triggerMove" v-model="form.trigger_move" :disabled="locked()">
											<option value="">Select</option>
											<option value="5">5</option>
											<option value="20">20</option>
											<option value="25">25</option>
											<option value="30">30</option>
											<option value="35">35</option>
											<option value="40">40</option>
											<option value="45">45</option>
											<option value="50">50</option>
											<option value="55">55</option>
											<option value="60">60</option>
										</Select>
									</Field>
								</div>
								<div class="col-sm-6">
									<!-- extra time amount -->
									<Field label="Extra Time Amount" for="timeAmount">
										<Select id="timeAmount" v-model="form.time_amount" :disabled="locked()">
											<option value="">Select</option>
											<option value="180">3 Minutes</option>
											<option value="300">5 Minutes</option>
											<option value="420">7 Minutes</option>
											<option value="600">10 Minutes</option>
											<option value="900">15 Minutes</option>
											<option value="1200">20 Minutes</option>
											<option value="1800">30 Minutes</option>
											<option value="2700">45 Minutes</option>
											<option value="3600">60 Minutes</option>
										</Select>
									</Field>
								</div>
							</div>
							<div class="row">
								<div class="col-sm-6">
									<!-- stones -->
									<Field label="Stones" for="piececount">
										<Input id="piececount" v-model="form.pieces" type="number" min="10" max="80" step="1" :disabled="locked()" />
									</Field>
								</div>
								<div class="col-sm-6">
									<!-- capstones -->
									<Field label="Capstones" for="capcount">
										<Input id="capcount" v-model="form.capstones" type="number" min="0" max="5" step="1" :disabled="locked()" />
									</Field>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
			<div class="display--flex justify-content--space-between flex-wrap--wrap gap--8 margin-top--8">
				<div>
					<Button pill id="reset-game-settings" type="button" @click="resetForm()">
						Reset
					</Button>
				</div>
				<div class="display--flex justify-content--end gap--8">
					<div>
						<Button variant="primary" pill id="createSeek" type="button" :disabled="game.createDisabled" @click="create()">Create</Button>
					</div>
					<div>
						<Button pill type="button" @click="hideDialog('creategamemodal')">Cancel</Button>
					</div>
					<div>
						<Button pill id="removeSeek" type="button" :hidden="!game.seekOut" :disabled="game.removeSeekDisabled" @click="removeSeek()">Remove Seek</Button>
					</div>
				</div>
			</div>
		</form>
	</div>
</template>

<style scoped>
.create-game-form__chevron {
	transition: all 0.3s ease;
}
.create-game-form__advanced[aria-expanded="true"] .create-game-form__chevron {
	transform: rotate(90deg);
}
</style>
