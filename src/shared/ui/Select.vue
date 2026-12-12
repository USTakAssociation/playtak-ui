<script setup lang="ts" generic="T extends string | number">
// A select; options are the slot. Its value keeps the bound type; v-model.number gives a number.
const [model, modifiers] = defineModel<T, 'number'>({
	required: true,
	set: (value) => (modifiers.number ? Number(value) : value) as T
});
</script>

<template>
	<select v-model="model" class="form-control"><slot /></select>
</template>
