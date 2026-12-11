<script setup lang="ts" generic="T extends string | number">
// A drop-down list of choices in the site's looks; the options are the slot. Its value keeps the
// type of what it is bound to, and v-model.number gives a number. Other attributes, such as id or
// disabled, go on the select.
const [model, modifiers] = defineModel<T, 'number'>({
	required: true,
	set: (value) => (modifiers.number ? Number(value) : value) as T
});
</script>

<template>
	<select v-model="model" class="form-control"><slot /></select>
</template>
