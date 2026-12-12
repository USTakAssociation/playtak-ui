// Which board is in use (3D or PTN Ninja), and whether this is a phone.
import {useSettingsStore}from '../settings/store.ts';
import {isMobileUserAgent}from '../settings/styles.ts';

export const boardMode = {is2D: false, mobile: isMobileUserAgent()};

// a saved choice wins; a phone that never chose gets 2D, unsaved so it never locks in
export function prefers2DBoard(): boolean{
	return useSettingsStore().values.board2D ?? boardMode.mobile;
}
