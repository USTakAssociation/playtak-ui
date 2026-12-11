<script setup lang="ts">
// A text box in the site's looks, or with multiline a textarea; type, id and other attributes go on
// the element. Bound with v-model it gives numbers for type="number" or .number, as v-model on an
// input does; or a caller can bind :value and @input itself, as the color pickers do.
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
