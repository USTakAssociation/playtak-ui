// The alert bar: a message in a Bootstrap alert color ('danger'…), for seven seconds or until closed.
// A new message replaces the current one and restarts the timer.
import {reactive}from 'vue';

const SHOWN_FOR = 7000;

export const alertBar = reactive({type: '', text: '', shown: false, slide: true});
let timer: ReturnType<typeof setTimeout> | undefined;

export function notify(type: string, message: string){
	Object.assign(alertBar, {type, text: message, shown: true, slide: true});
	clearTimeout(timer);
	timer = setTimeout(() => {
		alertBar.shown = false;
	}, SHOWN_FOR);
}

// × closes it at once
export function dismiss(){
	clearTimeout(timer);
	Object.assign(alertBar, {shown: false, slide: false});
}
