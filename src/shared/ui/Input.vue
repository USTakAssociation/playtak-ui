<script setup lang="ts">
// A text box, or a textarea with multiline. v-model gives numbers for type="number" or .number;
// callers may bind :value and @input instead.
import {useAttrs}from 'vue';

const {multiline = false} = defineProps<{multiline?: boolean}>();
const [model, modifiers] = defineModel<string | number, 'number'>();
const attrs = useAttrs();

function update(event: Event){
	const value = (event.target as HTMLInputElement).value;
	model.value = modifiers.number || attrs.type === 'number' ? Number(value) : value;
}
</script>

<template>
	<component :is="multiline ? 'textarea' : 'input'" class="form-control" :value="model" @input="update" />
</template>
