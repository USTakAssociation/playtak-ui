<script setup lang="ts">
// A drop-down list of looks to choose from, each with a picture, in Bootstrap's dropdown as the
// rest of the page still uses it.
import type {StyleValue}from 'vue';

export interface StyleItem{
	id: string;
	// the option's element id
	elementId: string;
	name: string;
	// a square picture of the look; none shows just the name
	picture?: StyleValue;
	deletable?: boolean;
}

defineProps<{
	buttonId: string;
	listId: string;
	label: string;
	items: StyleItem[];
	chosen: string | null;
	// the options' text alone, as the 2D themes are
	plain?: boolean;
}>();
const emit = defineEmits<{choose: [id: string]; delete: [id: string]}>();
</script>

<template>
	<div class="dropdown">
		<button :id="buttonId" class="btn btn-secondary select dropdown-toggle form-control text-left" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false">{{ label }}</button>
		<ul :id="listId" class="dropdown-menu settings-drop-down">
			<li v-for="item of items" :key="item.id">
				<button
					:id="item.elementId"
					class="btn btn-transparent dropdown-item"
					:class="{'flex gap--8 flex-align-center': !plain, active: item.id === chosen}"
					@click.prevent="emit('choose', item.id)"
				>
					<template v-if="item.picture">
						<div :style="item.picture"></div>
						<div>{{ item.name }}</div>
					</template>
					<template v-else>{{ item.name }}</template>
				</button>
				<button v-if="item.deletable" type="button" class="btn btn-transparent" :aria-label="`Delete ${item.name}`" @click="emit('delete', item.id)">
					<svg viewBox="0 0 24 24" fill="none"><g fill="none" stroke="var(--primary-stroke-color)"><path d="M10 11V17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M14 11V17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M4 7H20" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M6 7H12H18V18C18 19.6569 16.6569 21 15 21H9C7.34315 21 6 19.6569 6 18V7Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M9 5C9 3.89543 9.89543 3 11 3H13C14.1046 3 15 3.89543 15 5V7H9V5Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></g></svg>
				</button>
			</li>
		</ul>
	</div>
</template>
