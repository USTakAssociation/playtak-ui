<script setup lang="ts">
// The New Game dialog's Load Game: a game pasted as PTN or TPS.
import Input from '../../shared/ui/Input.vue';
import Field from '../../shared/ui/Field.vue';
import Button from '../../shared/ui/Button.vue';
import {hideDialog}from '../../shared/ui/dialogs.ts';
import {load}from '../game/play.ts';
import {ptnText}from './form.ts';

const loadGame = () => load();
</script>

<template>
	<div>
		<form role="form">
			<Field label="Paste PTN/TPS:" for="loadptntext">
				<Input v-model="ptnText" multiline type="text" id="loadptntext" />
			</Field>
		</form>
	</div>
	<div class="display--flex justify-content--end gap--8 margin-top--8">
		<div>
			<Button variant="primary" pill type="button" class="display--flex justify-content--center align-items--center" @click="loadGame()">Load</Button>
		</div>
		<div>
			<Button pill type="button" @click="hideDialog('creategamemodal')">Cancel</Button>
		</div>
	</div>
</template>
