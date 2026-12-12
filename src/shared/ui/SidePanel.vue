<script setup lang="ts">
// A panel docked to one side of the page, shown by v-model, with an optional arrow tab on its edge.
// Attributes (id, class, style) go on the panel.
import ArrowIcon from '../icons/ArrowIcon.vue';

defineOptions({inheritAttrs: false});
const open = defineModel<boolean>({required: true});
// width: the panel's outer width, where the tab sits while open
defineProps<{side: 'left' | 'right'; width?: number; tab?: {id: string; arrowId: string; title: string}}>();
</script>

<template>
	<div
		v-if="tab"
		:id="tab.id"
		class="toggle-wrapper flex flex-align-center"
		:class="`toggle-${side}`"
		:style="{[side]: open ? `${width}px` : '0px'}"
		data-toggle="tooltip" data-placement="auto" :title="tab.title"
		@click="open = !open"
	>
		<!-- points into the page while open on the left, out while open on the right -->
		<ArrowIcon :id="tab.arrowId" :class="{'rotate-arrow': open === (side === 'left')}" />
	</div>
	<div v-bind="$attrs" :hidden="!open"><slot /></div>
</template>
