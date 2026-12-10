<script setup lang="ts">
// New Game: a seek for others to accept, a scratch board, or a game loaded from PTN or TPS.
import {ref}from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {hideDialog}from '../../shared/ui/dialogs.ts';
import {notify}from '../../shared/notify.ts';
import type {SeekRequest}from '../../shared/protocol/protocol.ts';
import {chooseScratchSize, choosePreset, chooseSize, form, resetForm, restoreForm, scratch, seekFromForm}from './form.ts';

// server.js and game-interface.js
declare const server: {newSeek: boolean; seek(request: SeekRequest): void; removeseek(): void};
declare function playScratch(options: {size: string | number; pieces: string | number; capstones: string | number; opening: string}): void;
// reads the PTN or TPS from #loadptntext
declare function load(): void;
// for the template, which looks a bare name up on the component, never on the page
const removeSeek = () => server.removeseek();
const loadGame = () => load();

restoreForm();
const formElement = ref<HTMLFormElement>();
// a preset decides everything but your color and the opponent, whom it asks for
const locked = () => form.preset !== 'none';
const chosen = (event: Event) => (event.target as HTMLSelectElement).value;

function create(){
	if(server.newSeek){return;}
	if(!formElement.value!.reportValidity()){
		notify('danger', 'Please fill in all required fields before creating a seek.');
		return;
	}
	server.seek(seekFromForm());
}

function playScratchBoard(){
	playScratch({...scratch});
}
</script>

<template>
	<AppDialog id="creategamemodal" size="md">
		<template #title>
			<!-- MDI Icon (Apache 2.0) - checkerboard-plus - https://pictogrammers.com/library/mdi/icon/checkerboard-plus/ -->
			<svg viewBox="0 0 24 24">
				<path d="M19 17H22V19H19V22H17V19H14V17H17V14H19V17M8 16H12V12H8V16M12 12H16V8H12V12M2 2V22H13.54C13 21.42 12.63 20.74 12.36 20H8V16H4V12H8V8H4V4H8V8H12V4H16V8H20V12.36C20.74 12.63 21.42 13 22 13.54V2H2Z"></path>
			</svg>
			New Game
		</template>
		<ul class="nav nav-tabs" role="tablist">
			<li class="nav-item">
				<a
					class="nav-link active"
					data-toggle="tab"
					href="#create-game"
					role="tab"
					aria-controls="create-game"
					aria-selected="true"
				>
					<!-- MIT Icon https://www.svgrepo.com/svg/500504/circle-plus -->
					<svg class="stroke-primary navicon-20" viewBox="0 0 1024 1024">
						<g stroke-width="40" stroke-linejoin="round">
							<path d="M352 480h320a32 32 0 1 1 0 64H352a32 32 0 0 1 0-64z"/>
							<path d="M480 672V352a32 32 0 1 1 64 0v320a32 32 0 0 1-64 0z"/>
							<path d="M512 896a384 384 0 1 0 0-768 384 384 0 0 0 0 768zm0 64a448 448 0 1 1 0-896 448 448 0 0 1 0 896z"/>
						</g>
					</svg>
					Create Game
				</a>
			</li>
			<li class="nav-item">
				<a
					class="nav-link"
					data-toggle="tab"
					href="#play-scratch"
					role="tab"
					aria-controls="play-scratch"
					aria-selected="false"
				>
					<!-- MIT Icon https://www.svgrepo.com/svg/509349/edit-2 -->
					<svg class="navicon-20" viewBox="0 0 20 20" fill="none">
						<path fill-rule="evenodd" d="M15.198 3.52a1.612 1.612 0 012.223 2.336L6.346 16.421l-2.854.375 1.17-3.272L15.197 3.521zm3.725-1.322a3.612 3.612 0 00-5.102-.128L3.11 12.238a1 1 0 00-.253.388l-1.8 5.037a1 1 0 001.072 1.328l4.8-.63a1 1 0 00.56-.267L18.8 7.304a3.612 3.612 0 00.122-5.106zM12 17a1 1 0 100 2h6a1 1 0 100-2h-6z"/>
					</svg>
					Play Scratch
				</a>
			</li>
			<li class="nav-item">
				<a
					class="nav-link"
					data-toggle="tab"
					href="#load-game"
					role="tab"
					aria-controls="load-game"
					aria-selected="false"
				>
					<!-- MIT Icon https://www.svgrepo.com/svg/435972/upload -->
					<svg class="navicon-20" viewBox="-0.01 0 16.021 16.021">
						<path class="stroke-primary" stroke-width="0.5" stroke-linejoin="round" d="M26.172,4.877a.5.5,0,0,1-.05-.7l3.5-4.029a.519.519,0,0,1,.756,0l3.5,4.029a.5.5,0,0,1-.756.656L30.5,1.809V12.5a.5.5,0,0,1-1,0V1.809L26.878,4.828A.5.5,0,0,1,26.172,4.877ZM35,12.5a.5.5,0,1,0-.5.5A.5.5,0,0,0,35,12.5ZM35.5,8h-2a.5.5,0,0,0,0,1h2A1.5,1.5,0,0,1,37,10.5v3A1.5,1.5,0,0,1,35.5,15h-11A1.5,1.5,0,0,1,23,13.5v-3A1.5,1.5,0,0,1,24.5,9h2a.5.5,0,0,0,0-1h-2A2.5,2.5,0,0,0,22,10.5v3A2.5,2.5,0,0,0,24.5,16h11A2.5,2.5,0,0,0,38,13.5v-3A2.5,2.5,0,0,0,35.5,8Z" transform="translate(-22 0.021)"/>
					</svg>
					Load Game
				</a>
			</li>
		</ul>
		<div class="tab-content margin-top--8">
			<div
				class="tab-pane fade show active"
				id="create-game"
				role="tabpanel"
				aria-labelledby="create-game"
			>
				<div>
					<form id="create-game-form" ref="formElement" role="form">
						<div class="row">
							<div class="col-sm-6">
								<!-- opponent -->
								<div
									class="form-group"
									data-toggle="tooltip" data-placement="auto" title="Enter the name of another player to allow only that player to join"
								>
									<label for="opname">Opponent</label>
									<input id="opname" v-model="form.opponent" class="form-control" type="text" :required="locked()" />
								</div>

							</div>
							<div class="col-sm-6">
								<!-- preset -->
								 <div class="form-group">
									<label for="preset">Presets</label>
									<select id="preset" class="form-control" :value="form.preset" @change="choosePreset(chosen($event))">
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
									</select>
								</div>
							</div>
						</div>
						<div class="row">
							<div class="col-sm-6">
								<!-- color select -->
								<div class="form-group" data-toggle="tooltip" data-placement="auto" title="Select your color, white will move first">
									<label for="colorselect">My Color</label>
									<select id="colorselect" v-model="form.color" class="form-control">
										<option value="A">Random</option>
										<option value="W">White</option>
										<option value="B">Black</option>
									</select>
								</div>
							</div>
							<div class="col-sm-6">
								<!-- game type -->
								<div
									class="form-group"
									data-toggle="tooltip" data-placement="auto" title="Game type - Tournament games will be marked as such in the database, they also allow greater time to reconnect if a player is disconnected during the game. Unrated games do not count towards the players' rating"
								>
									<label for="gametype">Game type</label>
									<select id="gametype" v-model="form.type" class="form-control" :disabled="locked()">
										<option value="0">Normal</option>
										<option value="1">Tournament</option>
										<option value="2">Unrated</option>
									</select>
								</div>
							</div>
						</div>
						<div class="row">
							<div class="col-sm-6">
								<!-- board size -->
								<div class="form-group">
									<label for="boardsize">Board Size</label>
									<select id="boardsize" class="form-control" :value="form.size" :disabled="locked()" @change="chooseSize(chosen($event))">
										<option value="3">3x3</option>
										<option value="4">4x4</option>
										<option value="5">5x5</option>
										<option value="6">6x6</option>
										<option value="7">7x7</option>
										<option value="8">8x8</option>
									</select>
								</div>
							</div>
							<div class="col-sm-6">
								<!-- komi -->
								<div
									class="form-group"
									data-toggle="tooltip" data-placement="auto" title="Komi - If the game ends without a road, black will get this number on top of their flat count when the winner is determined. 2 is the generally agreed-upon value"
								>
									<label for="komiselect">Komi</label>
									<select id="komiselect" v-model="form.komi" class="form-control" :disabled="locked()">
										<option value="0">0</option>
										<option value="1">&frac12;</option>
										<option value="2">1</option>
										<option value="3">1&frac12;</option>
										<option value="4">2</option>
										<option value="5">2&frac12;</option>
										<option value="6">3</option>
										<option value="7">3&frac12;</option>
										<option value="8">4</option>
									</select>
								</div>
							</div>
						</div>
						<div class="row">
							<div class="col-sm-6">
								<!-- time -->
								<div class="form-group">
									<label for="timeselect">Time (minutes per player)</label>
									<select id="timeselect" v-model="form.time" class="form-control" :disabled="locked()">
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
									</select>
								</div>
							</div>
							<div class="col-sm-6">
								<!-- time inc -->
								<div class="form-group">
									<label for="incselect">Increment (seconds)
										<button type="button" class="btn btn-link p-0 align-baseline" style="line-height:1;vertical-align:middle;" data-toggle="popover" data-trigger="focus" data-placement="top" data-html="true" data-content="The increment is the time added to your clock after each move.<br><br><b>n</b> = the current move number. Pick <b>n</b> to make the increment grow each move: move&nbsp;1 = +1s, move&nbsp;2 = +2s, move&nbsp;3 = +3s&hellip; <b>2n</b> doubles it (+2s, +4s, +6s&hellip;).<br><br>A fixed number like <b>20</b> adds the same amount every move." aria-label="Increment scaling help">&#9432;</button>
									</label>
									<select id="incselect" v-model="form.increment" class="form-control" :disabled="locked()">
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
									</select>
								</div>
							</div>
						</div>
						<div class="row">
							<div class="col-sm-6">
								<!-- opening -->
								<div
									class="form-group"
									data-toggle="tooltip" data-placement="auto" title="Opening - Single Swap: each player's first move places one of the opponent's flats. Double Black Stack: White's first move instead places a stack of two black flats."
								>
									<label for="openingselect">Opening</label>
									<select id="openingselect" v-model="form.opening" class="form-control" :disabled="locked()">
										<option value="swap">Single Swap</option>
										<option value="double black stack">Double Black Stack</option>
									</select>
								</div>
							</div>
						</div>
						<div class="accordion" id="accordionExample">
							<div class="card">
								<div class="card-header" id="headingOne">
									<h2 class="margin--0">
										<button class="btn btn-link btn-block left btn-nav-accordion" type="button" data-toggle="collapse" data-target="#collapseOne" aria-expanded="false" aria-controls="collapseOne">
											<!-- PD Icon https://www.svgrepo.com/svg/511422/arrow-right-336 -->
											<svg class="verticle-align--middle fa-chevron-right fill-primary svg-small" viewBox="-4.5 0 20 20">
												<g stroke-width="2" fill-rule="evenodd">
													<g transform="translate(-305.000000, -6679.000000)">
														<g transform="translate(56.000000, 160.000000)">
															<path d="M249.365851,6538.70769 L249.365851,6538.70769 C249.770764,6539.09744 250.426289,6539.09744 250.830166,6538.70769 L259.393407,6530.44413 C260.202198,6529.66364 260.202198,6528.39747 259.393407,6527.61699 L250.768031,6519.29246 C250.367261,6518.90671 249.720021,6518.90172 249.314072,6519.28247 L249.314072,6519.28247 C248.899839,6519.67121 248.894661,6520.31179 249.302681,6520.70653 L257.196934,6528.32352 C257.601847,6528.71426 257.601847,6529.34685 257.196934,6529.73759 L249.365851,6537.29462 C248.960938,6537.68437 248.960938,6538.31795 249.365851,6538.70769" ></path>
														</g>
													</g>
												</g>
											</svg>
											Advanced Options
										</button>
									</h2>
								</div>
								<div id="collapseOne" class="collapse" aria-labelledby="headingOne" data-parent="#accordionExample">
									<div class="card-body">
										<div class="row">
											<div class="col-sm-6">
												<!-- extra time trigger move -->
												<div class="form-group">
													<label for="triggerMove">Extra Time Trigger Move</label>
													<select id="triggerMove" v-model="form.trigger_move" class="form-control" :disabled="locked()">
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
													</select>
												</div>
											</div>
											<div class="col-sm-6">
												<!-- extra time amount -->
												<div class="form-group">
													<label for="timeAmount">Extra Time Amount</label>
													<select id="timeAmount" v-model="form.time_amount" class="form-control" :disabled="locked()">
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
													</select>
												</div>
											</div>
										</div>
										<div class="row">
											<div class="col-sm-6">
												<!-- stones -->
												<div class="form-group">
													<label for="piececount">Stones</label>
													<input id="piececount" v-model="form.pieces" class="form-control" type="number" min="10" max="80" step="1" :disabled="locked()" />
												</div>
											</div>
											<div class="col-sm-6">
												<!-- capstones -->
												<div class="form-group">
													<label for="capcount">Capstones</label>
													<input id="capcount" v-model="form.capstones" class="form-control" type="number" min="0" max="5" step="1" :disabled="locked()" />
												</div>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>
						<div class="flex flex-space-between flex-wrap gap--8 margin-top--8">
							<div>
								<button id="reset-game-settings" type="button" class="btn btn-pill btn-secondary" @click="resetForm()">
									Reset
								</button>
							</div>
							<div class="flex flex-end gap--8">
								<div>
									<button id="createSeek" type="button" class="btn btn-pill btn-primary" @click="create()">Create</button>
								</div>
								<div>
									<button type="button" class="btn btn-pill btn-secondary" @click="hideDialog('creategamemodal')">Cancel</button>
								</div>
								<div>
									<button id="removeSeek" type="button" class="btn btn-pill btn-secondary" hidden="true" @click="removeSeek()">Remove Seek</button>
								</div>
							</div>
						</div>
					</form>
				</div>
			</div>
			<div class="tab-pane fade" id="play-scratch" role="tabpanel" aria-labelledby="play-scratch">
				<div class="row">
					<div class="col-sm-6">
						<div class="form-group">
							<label for="scratchBoardSize">Board Size</label>
							<select id="scratchBoardSize" class="form-control" :value="scratch.size" @change="chooseScratchSize(chosen($event))">
								<option value="3">3x3</option>
								<option value="4">4x4</option>
								<option value="5">5x5</option>
								<option value="6">6x6</option>
								<option value="7">7x7</option>
								<option value="8">8x8</option>
							</select>
						</div>

					</div>
					<div class="col-sm-6">
						<div class="form-group" data-toggle="tooltip" data-placement="auto" title="Opening - Single Swap: each player's first move places one of the opponent's flats. Double Black Stack: white's first move instead places a stack of two black flats.">
							<label for="scratchOpeningSelect">Opening</label>
							<select id="scratchOpeningSelect" v-model="scratch.opening" class="form-control">
								<option value="swap">Single Swap</option>
								<option value="double black stack">Double Black Stack</option>
							</select>
						</div>
					</div>
				</div>
				<div class="row">
					<div class="col-sm-6">
						<div class="form-group">
							<label for="scratchPieceCount">Stones</label>
							<input id="scratchPieceCount" v-model="scratch.pieces" class="form-control" type="number" min="10" max="80" step="1" />
						</div>
					</div>
					<div class="col-sm-6">
						<div class="form-group">
							<label for="scratchCapCount">Capstones</label>
							<input id="scratchCapCount" v-model="scratch.capstones" class="form-control" type="number" min="0" max="5" step="1" />
						</div>

					</div>
				</div>
				<div class="flex flex-end gap--8 margin-top--8">
					<div>
						<form role="form" @submit.prevent="playScratchBoard()">
							<button type="submit" class="btn btn-pill btn-primary">Play Scratch</button>
						</form>
					</div>
					<div>
						<button type="button" class="btn btn-pill btn-secondary" @click="hideDialog('creategamemodal')">Cancel</button>
					</div>
				</div>
			</div>
			<div
				class="tab-pane fade"
				id="load-game"
				role="tabpanel"
				aria-labelledby="load-game"
			>
				<div>
					<form role="form">
						<div class="form-group">
							<label>Paste PTN/TPS:</label>
							<textarea type="text" class="form-control" id="loadptntext" ></textarea>
						</div>
					</form>
				</div>
				<div class="flex flex-end gap--8 margin-top--8">
					<div>
						<button type="button" class="btn btn-pill btn-primary flex flex-center flex-align-center" @click="loadGame()">Load</button>
					</div>
					<div>
						<button type="button" class="btn btn-pill btn-secondary" @click="hideDialog('creategamemodal')">Cancel</button>
					</div>
				</div>
			</div>
		</div>
	</AppDialog>
</template>
