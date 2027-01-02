<script setup lang="ts">
// The New Game dialog's scratch board: size, opening and pieces, played alone.
import Input from '../../shared/ui/Input.vue';
import Field from '../../shared/ui/Field.vue';
import Select from '../../shared/ui/Select.vue';
import Button from '../../shared/ui/Button.vue';
import {hideDialog}from '../../shared/ui/dialogs.ts';
import {playScratch}from '../game/play.ts';
import {chooseScratchSize, scratch}from './form.ts';

function playScratchBoard(){
	playScratch({...scratch});
}
</script>

<template>
	<div class="row">
		<div class="col-sm-6">
			<Field label="Board Size" for="scratchBoardSize">
				<Select id="scratchBoardSize" :model-value="scratch.size" @update:model-value="chooseScratchSize">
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
			<Field label="Opening" for="scratchOpeningSelect" data-toggle="tooltip" data-placement="bottom" title="Opening - Single Swap: each player's first move places one of the opponent's flats. Double Black Stack: white's first move instead places a stack of two black flats.">
				<Select id="scratchOpeningSelect" v-model="scratch.opening">
					<option value="swap">Single Swap</option>
					<option value="double black stack">Double Black Stack</option>
				</Select>
			</Field>
		</div>
	</div>
	<div class="row">
		<div class="col-sm-6">
			<Field label="Stones" for="scratchPieceCount">
				<Input id="scratchPieceCount" v-model="scratch.pieces" type="number" min="10" max="80" step="1" />
			</Field>
		</div>
		<div class="col-sm-6">
			<Field label="Capstones" for="scratchCapCount">
				<Input id="scratchCapCount" v-model="scratch.capstones" type="number" min="0" max="5" step="1" />
			</Field>

		</div>
	</div>
	<div class="display--flex justify-content--end gap--8 margin-top--8">
		<div>
			<form role="form" @submit.prevent="playScratchBoard()">
				<Button variant="primary" pill type="submit">Play Scratch</Button>
			</form>
		</div>
		<div>
			<Button pill type="button" @click="hideDialog('creategamemodal')">Cancel</Button>
		</div>
	</div>
</template>
