// Which board is in use, the 3D one or PTN Ninja, and whether this is a phone, which starts on the 2D board.
import {useSettingsStore}from '../settings/store.ts';
import {isMobileUserAgent}from '../settings/styles.ts';

export const boardMode = {is2D: false, mobile: isMobileUserAgent()};

// a choice made always wins; a phone that never chose gets the 2D board. That default is not saved, so it never locks a mode in.
export function prefers2DBoard(): boolean{
	return useSettingsStore().values.board2D ?? boardMode.mobile;
}
