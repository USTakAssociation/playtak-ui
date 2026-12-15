<script setup lang="ts">
// A labelled form control (the slot). With for, the label sits above; without, it wraps the control.
// Other attributes, like a tooltip, go on the group.
const props = defineProps<{label: string; for?: string}>();
</script>

<template>
	<div class="form-group">
		<template v-if="props.for">
			<label :for="props.for">{{ label }}</label>
			<slot />
		</template>
		<label v-else>{{ label }} <slot /></label>
	</div>
</template>
