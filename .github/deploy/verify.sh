#!/usr/bin/env bash
# verify.sh <site url> [version]
# The site loads, with every /assets/ file its page names. Given a version (the commit deployed), also that
# version.txt says so, and that the app's routes get the app's page: the server falls back to index.html, and
# nothing else answers at those paths (like the old games history app at /games).
set -euo pipefail

url=${1%/} want=${2:-}
fail(){ echo "::error::$*"; exit 1; }
# the query string gets past any cache in front of the site
get(){ curl -fsS --compressed --retry 3 --retry-delay 5 --retry-all-errors "$@"; }

home=$(get "$url/?v=${want:-now}") || fail "$url/ doesn't load"
assets=$(grep -oE '/assets/[^"'\'' )]+' <<< "$home" | sort -u || true)
for a in $assets; do
	get -o /dev/null "$url$a" || fail "$url$a, named by $url/, doesn't load"
done
echo "$url/ loads, with $(wc -w <<< "$assets") assets"

if [ -n "$want" ]; then
	got=$(get "$url/version.txt?v=$want") || fail "$url/version.txt doesn't load"
	[ "$got" = "$want" ] || fail "$url is at version ${got:-?}, not $want"
	echo "$url is at version $want"
	for route in /ratings /games; do
		page=$(get "$url$route?v=$want") || fail "$url$route doesn't load"
		[ "$page" = "$home" ] || fail "$url$route isn't the app's page: the server's fallback to index.html is missing, or something else answers there"
		echo "$url$route gets the app"
	done
	get -o /dev/null "$url/sw.js" || fail "$url/sw.js doesn't load"
fi
