// A message in the page's alert bar; type is a Bootstrap alert color such as 'danger'.
// main.js replaces window.alert with the bar.
export function notify(type: string, message: string){
	(window.alert as unknown as (type: string, message: string) => void)(type, message);
}
