#!/bin/bash
# Puts the web app on the gh-pages branch, which is what the site serves. Run by publish.yml and way-back.yml.
#   site.sh publish                       puts the checked-out commit of main on the site
#   site.sh back <tag>                    puts the site back to an earlier tag
#   site.sh live <address>                waits until the address serves what is on gh-pages
#   site.sh stamp <version> <published>   fills the version and date into the page, from stdin to stdout
#   site.sh stamp-cache <commit>          fills the commit into the cache name of sw.js, from stdin to stdout
#   site.sh stamp-prints <tree>           fills the fingerprint of each file of the tree into sw.js, from stdin to stdout
# What the site held is tagged before each change, and gh-pages only ever moves forward: nothing is force-pushed.
set -euo pipefail

# Only what the app needs, never the rest of the repository.
FILES=(index.html manifest.webmanifest sw.js .nojekyll icon-180.png icon-192.png icon-512.png page fonts)
SITE=refs/remotes/origin/gh-pages
export GIT_AUTHOR_NAME='github-actions[bot]' GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com'
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL

die() { echo "$1" >&2; exit 1; }

stamp() {
  [[ $1 =~ ^[0-9]+$ && $2 =~ ^[0-9TZ:-]+$ ]] || die 'The version or the date is not in the right form.'
  fill "const BUILD={version:'',published:''};" "const BUILD={version:'$1',published:'$2'};" 'The page has no single place for its version.'
}

stamp_cache() {
  [[ $1 =~ ^[0-9a-f]{12,}$ ]] || die 'The commit is not in the right form.'
  fill "const CACHE = 'fuel-local';" "const CACHE = 'fuel-$1';" 'sw.js has no single place for its cache name.'
}

# The SHA-256 of each file of tree $1, so that the service worker can refuse a file of another version. sw.js holds them.
stamp_prints() {
  local files type id path sum list=
  files=$(git ls-tree -r "$1") || die 'The files to fingerprint could not be listed.'
  while read -r _ type id path; do
    case $path in sw.js | .nojekyll) continue ;; esac
    [[ $type == blob && $path =~ ^[A-Za-z0-9._/-]+$ ]] || die "No fingerprint can be made for $path."
    sum=$(git cat-file blob "$id" | shasum -a 256) || die "No fingerprint can be made for $path."
    list+="'$path':'${sum%% *}',"
  done <<<"$files"
  [[ $list == *"'index.html':"* ]] || die 'There is no page to fingerprint.'
  fill 'const PRINTS = {};' "const PRINTS = {${list%,}};" 'sw.js has no single place for its fingerprints.'
}

# Copies stdin to stdout with the one line $1 replaced by $2. Without exactly one such line it stops with $3.
fill() {
  local file count
  file=$(mktemp)
  cat >"$file"
  count=$(grep -cxF "$1" "$file") || true
  [ "$count" = 1 ] || die "$3"
  sed "s|^$1\$|$2|" "$file"
  rm "$file"
}

# A tree with the site files of commit $1. $2 and $3, if given, are the page and the sw.js to use, as blobs. $4, if
# given, is a commit whose workflow files go in too.
tree() {
  local dir id
  dir=$(mktemp -d)
  export GIT_INDEX_FILE=$dir/index
  git read-tree --empty
  git ls-tree -r "$1" -- "${FILES[@]}" | git update-index --index-info
  if [ -n "${2:-}" ]; then git update-index --add --cacheinfo "100644,$2,index.html"; fi
  if [ -n "${3:-}" ]; then git update-index --add --cacheinfo "100644,$3,sw.js"; fi
  if [ -n "${4:-}" ]; then git ls-tree -r "$4" -- .github | git update-index --index-info; fi
  id=$(git write-tree)
  unset GIT_INDEX_FILE
  rm -rf "$dir"
  echo "$id"
}

get_site() { git fetch --quiet --tags origin "+refs/heads/gh-pages:$SITE"; git rev-parse "$SITE"; }

# Tags commit $1, what the site holds now, as $2. GitHub can refuse a workflow's push of a commit that holds workflow
# files, as gh-pages did when it was filled by hand. The tag then goes on a copy with the site files alone.
keep() {
  local old=$1 name=$2 n=1 at copy
  while at=$(git rev-parse --quiet --verify "refs/tags/$name^{commit}"); do
    if [ "$at" = "$old" ]; then echo "The site as it was is already tagged $name."; return; fi
    n=$((n + 1)); name=$2-$n
  done
  if ! git push --quiet origin "$old:refs/tags/$name"; then
    copy=$(git commit-tree "$(tree "$old")" -m "The site files of $old")
    git push --quiet origin "$copy:refs/tags/$name"
  fi
  echo "The site as it was is tagged $name."
}

# Adds a commit to gh-pages, after $1, with the site files of $2, the page $3 and the sw.js $4. If GitHub refuses the
# removal of the old workflow files, they stay as they are.
put() {
  local old=$1 new
  new=$(git commit-tree "$(tree "$2" "$3" "$4")" -p "$old" -m "$5")
  if ! git push --quiet origin "$new:refs/heads/gh-pages"; then
    new=$(git commit-tree "$(tree "$2" "$3" "$4" "$old")" -p "$old" -m "$5")
    git push --quiet origin "$new:refs/heads/gh-pages"
  fi
}

publish() {
  [ "$(git rev-parse --is-shallow-repository)" = false ] || die 'The version counts every merge, so it needs the full history.'
  local version old on page files worker
  version=$(git rev-list --count --first-parent HEAD)
  old=$(get_site)
  on=$(git show "$old:index.html" | sed -n "s/^const BUILD={version:'\([0-9]*\)'.*/\1/p")
  if [ "${on:-0}" -ge "$version" ]; then echo "The site already has version $on. Version $version is not newer."; return; fi
  page=$(git show HEAD:index.html | stamp "$version" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" | git hash-object -w --stdin)
  files=$(tree HEAD "$page") # the files as the site will serve them
  worker=$(git show HEAD:sw.js | stamp_cache "$(git rev-parse --short=12 HEAD)" | stamp_prints "$files" | git hash-object -w --stdin)
  keep "$old" "before-version-$version"
  put "$old" HEAD "$page" "$worker" "Publish version $version, main at $(git rev-parse --short HEAD)"
  echo "Version $version is on gh-pages."
}

back() {
  local old from
  old=$(get_site)
  [[ $1 == before-* ]] || die 'Give a tag that starts with "before-".'
  from=$(git rev-parse --quiet --verify "refs/tags/$1^{commit}") || die "There is no tag $1."
  git cat-file -e "$from:index.html" || die "The tag $1 holds no page."
  if [ "$(tree "$from")" = "$(tree "$old")" ]; then echo "The site already is what $1 holds."; return; fi
  keep "$old" "before-way-back-$(date -u +%Y-%m-%d-%H%M)"
  put "$old" "$from" '' '' "Put back $1"
  echo "The site is back to $1."
}

live() {
  local dir
  get_site >/dev/null
  dir=$(mktemp -d)
  git show "$SITE:index.html" >"$dir/wanted"
  # A push made by a workflow does not always start the build of the site, so ask for one.
  gh api --silent --method POST "repos/$GITHUB_REPOSITORY/pages/builds" || echo 'GitHub took no build request. Waiting for its own.'
  for ((i = 0; i < ${TRIES:-40}; i++)); do
    if curl -fsS "$1?at=$(date +%s)" -o "$dir/served" && cmp -s "$dir/wanted" "$dir/served"; then echo "$1 is up to date."; return; fi
    sleep "${PAUSE:-15}"
  done
  die "$1 does not serve what is on gh-pages yet. See Settings, Pages in the repository."
}

case ${1:-} in
  publish) publish ;;
  back) back "${2:?Give a tag.}" ;;
  live) live "${2:?Give the address.}" ;;
  stamp) stamp "${2:?}" "${3:?}" ;;
  stamp-cache) stamp_cache "${2:?}" ;;
  stamp-prints) stamp_prints "${2:?}" ;;
  *) die 'Use: site.sh publish, back <tag>, live <address>, stamp <version> <published>, stamp-cache <commit> or stamp-prints <tree>.' ;;
esac
