// How the connection is doing, for the banner that says so while it is not well: one place, updated in
// step, in place of an alert for each thing that happens.
import {reactive}from 'vue';

export const link = reactive({
	// ok; quiet: a reply is overdue; reconnecting: lost, and trying again
	state: 'ok' as 'ok' | 'quiet' | 'reconnecting',
	// why it was lost, and the close code for reports
	reason: '',
	code: 0,
	// tries since it was lost, and when the next one is (Date.now() time)
	attempt: 0,
	nextTryAt: 0
});

// what a close code says happened, in words for the player
export function closeReason(code: number): string{
	if(code === 4000){return 'The server stopped answering.';}
	if(code === 1001){return 'The server went away, likely to restart.';}
	if(code === 1000){return 'The server closed the connection.';}
	return 'The connection was cut.';
}
