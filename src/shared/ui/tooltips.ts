// Bootstrap's tooltips and popovers, made for every element that asks for one. One inside a dialog
// goes in the dialog: a dialog sits above the whole page, so one put on the page would be hidden.
import {onMounted, onUpdated}from 'vue';

type Tipped = {each(fn: (this: HTMLElement) => void): void; tooltip(options: object | string): void; popover(options: object): void};
declare const $: (target: string | HTMLElement) => Tipped;

function container(el: HTMLElement){
	return el.closest('dialog') ?? 'body';
}

export function refreshTooltips(){
	$('[data-toggle="tooltip"]').each(function(){
		$(this).tooltip({container: container(this), trigger: 'hover'});
	});
}

export function disposeTooltips(){
	$('[data-toggle="tooltip"]').tooltip('dispose');
}

export function refreshPopovers(){
	$('[data-toggle="popover"]').each(function(){
		$(this).popover({container: container(this)});
	});
}

// main.js: whether help texts show as tooltips; not yet defined when Vue mounts first
declare const hovertext: boolean | undefined;

// Tooltips for what a component draws, each time it draws
export function useTooltips(){
	const refresh = () => {
		if(typeof hovertext !== 'undefined' && hovertext){refreshTooltips();}
	};
	onMounted(refresh);
	onUpdated(refresh);
}
