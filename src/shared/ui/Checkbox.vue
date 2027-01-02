<script setup lang="ts">
// A checkbox with its label. A setting that is still unset (null) shows `default` until it's changed.
// Other attributes, like a tooltip, go on the row.
const {default: unset = false} = defineProps<{id: string; label: string; default?: boolean}>();
const model = defineModel<boolean | null>();
</script>

<template>
	<div>
		<label>
			<input :id="id" type="checkbox" :checked="model ?? unset" @change="model = ($event.target as HTMLInputElement).checked">
			{{ label }}
		</label>
	</div>
</template>
