// The alert bar at the foot of the page: a message in a Bootstrap alert color such as 'danger', shown
// for seven seconds and then slid away, or closed with its ×. A new message takes the place of the
// one showing and starts the time again. The old scripts call it as alert(type, message).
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
