#!/usr/bin/env bash
# Runs on the web server, from .github/workflows/deploy.yml.
#   deploy.sh deploy   <site dir> <gz script> <run id> <site.tar.gz>
#   deploy.sh rollback <site dir> <gz script> <run id>
# The site dir becomes exactly the build, apart from the files other jobs put there (KEEP), which are never
# backed up, replaced or removed, and earlier builds' assets, kept a while for pages opened before the deploy.
set -euo pipefail

cmd=$1 dir=${2%/} gz=$3 run=$4
backups=$HOME/playtak-ui-backups/$(basename "$dir")
# named by run, so a rollback only ever restores the backup its own deploy made
backup=$backups/$run.tar.gz

# not ours: the games database export and robots.txt.
# (The old games history app in games/ and the rating list the old ratings.html read are removed now that
# /games and /ratings are in this app: backed up like the rest, so a rollback brings them back.)
KEEP=(games_anon.db.gz robots.txt)
rsync_keep=() tar_keep=()
for f in "${KEEP[@]}"; do
	rsync_keep+=(--exclude "/$f")
	tar_keep+=(--exclude "./$f")
done

# Earlier builds' files in assets/ stay this many days after their build stops being live: a page opened before
# a deploy still loads its own build's chunks (a page, the 3D board). Their names are hashed, so no two builds
# share one by mistake. assets/.live lists the live build's own files, so the next deploy knows what it retires.
assets_kept_days=7

# the site dir made the same as <from>; -I copies every file, even one whose size and time match the live one
replace(){
	local from=$1
	# the build going live lists its files; a backup put back on a rollback already has its list from then
	if [ -d "$from/assets" ] && [ ! -f "$from/assets/.live" ]; then
		(cd "$from/assets" && find . -type f ! -name '*.gz' | sed 's|^\./||' | sort) | sudo tee "$from/assets/.live" > /dev/null
	fi
	# the live build's files the incoming one doesn't have retire now: their days count from today, not from when
	# their build was made (it may have been live for weeks)
	if [ -f "$dir/assets/.live" ]; then
		while IFS= read -r f; do
			if [ -n "$f" ] && ! grep -qxF -- "$f" "$from/assets/.live" 2> /dev/null; then
				sudo touch -c "$dir/assets/$f" "$dir/assets/$f.gz"
			fi
		done < "$dir/assets/.live"
	fi
	sudo rsync -a -I --delete --filter 'P /assets/**' "${rsync_keep[@]}" "$from/" "$dir/"
	# a site from before .live (a rollback that far) has no list; the outgoing one's would be wrong
	if [ ! -f "$from/assets/.live" ]; then sudo rm -f "$dir/assets/.live"; fi
	# retired files go once old enough, never the live build's; then .gz copies left without theirs
	if [ -d "$dir/assets" ]; then
		sudo find "$dir/assets" -type f ! -name '*.gz' ! -name .live -mtime +"$assets_kept_days" \
			-exec sh -c 'grep -qxF -- "${1#"$2"/assets/}" "$2/assets/.live" 2> /dev/null || rm -f "$1"' _ {} "$dir" \;
		sudo find "$dir/assets" -type f -name '*.gz' -exec sh -c '[ -e "${1%.gz}" ] || rm -f "$1"' _ {} \;
	fi
	bash "$gz"
	sudo chown -R ubuntu:ubuntu "$dir"
	echo "$dir is at version $(cat "$dir/version.txt" 2>/dev/null || echo 'before versions')"
}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

case $cmd in
deploy)
	tar -xzf "$5" -C "$work"
	mkdir -p "$backups"
	# written under another name first: rollback trusts a backup only once it's whole
	sudo tar -czf "$backup.part" "${tar_keep[@]}" -C "$dir" .
	sudo mv "$backup.part" "$backup"
	echo "backed up $dir to $backup"
	replace "$work"
	# only this deploy's backup is kept
	find "$backups" -name '*.tar.gz' ! -path "$backup" -exec sudo rm -f {} +
	;;
rollback)
	if [ ! -f "$backup" ]; then
		echo "no backup from run $run: the deploy stopped before changing the site"
		exit 0
	fi
	sudo tar -xzf "$backup" -C "$work"
	replace "$work"
	;;
*)
	echo "usage: deploy.sh deploy|rollback ..." >&2
	exit 2
	;;
esac
