#!/usr/bin/env bash
# Stages only the files a FiveM server needs into build/fa_minigames/ and zips
# it, so the release asset can be dropped straight into the resources folder.
#
# Usage: .github/scripts/package-release.sh <tag>   (run from the repository root
# after `npm run build` in web/)
set -euo pipefail

TAG="${1:?usage: package-release.sh <tag>}"
RESOURCE="fa_minigames"
OUT="build"
STAGE="$OUT/$RESOURCE"

# Files and folders shipped in the resource. Everything else (web sources,
# node tooling, docs images, GitHub files) stays out of the archive.
INCLUDE=(
  fxmanifest.lua
  config.lua
  client
  shared
  locales
  web/dist
  LICENSE
  README.md
)

normalize() { local v="${1#v}"; while [[ "$v" == *.0 ]]; do v="${v%.0}"; done; echo "$v"; }

manifest_version="$(sed -n "s/^version[[:space:]]*['\"]\([^'\"]*\)['\"].*/\1/p" fxmanifest.lua)"
if [[ "$(normalize "$TAG")" != "$(normalize "$manifest_version")" ]]; then
  echo "::error::Tag $TAG does not match fxmanifest.lua version '$manifest_version'." >&2
  exit 1
fi

if [[ ! -f web/dist/index.html ]]; then
  echo "::error::web/dist is missing. Run 'npm run build' in web/ first." >&2
  exit 1
fi

rm -rf "$OUT"
mkdir -p "$STAGE"
for path in "${INCLUDE[@]}"; do
  mkdir -p "$STAGE/$(dirname "$path")"
  cp -R "$path" "$STAGE/$path"
done

# Every file referenced by fxmanifest.lua must exist in the package.
missing=0
while IFS= read -r pattern; do
  shopt -s nullglob
  matches=("$STAGE"/$pattern)
  shopt -u nullglob
  if [[ ${#matches[@]} -eq 0 ]]; then
    echo "::error::fxmanifest.lua references '$pattern' but it is not in the package." >&2
    missing=1
  fi
done < <(grep -oE "'[^']+\.(lua|html)'|'[^']+/\*'" fxmanifest.lua | tr -d "'")
[[ $missing -eq 0 ]] || exit 1

# Release notes: the CHANGELOG section for this version, if present.
version="$(normalize "$TAG")"
awk -v version="$version" '
  function norm(v) { while (v ~ /\.0$/) sub(/\.0$/, "", v); return v }
  /^## / { split($2, parts, " "); inside = (norm(parts[1]) == version); next }
  inside { print }
' CHANGELOG.md | sed -e '/./,$!d' > "$OUT/release-notes.md"
if [[ ! -s "$OUT/release-notes.md" ]]; then
  echo "See [CHANGELOG.md](CHANGELOG.md) for details." > "$OUT/release-notes.md"
fi
printf '\n**Installation:** download `%s.zip`, extract it into your `resources` folder and add `ensure %s` to `server.cfg`.\n' \
  "$RESOURCE" "$RESOURCE" >> "$OUT/release-notes.md"

(cd "$OUT" && zip -qr -X "$RESOURCE.zip" "$RESOURCE")
echo "Created $OUT/$RESOURCE.zip:"
unzip -l "$OUT/$RESOURCE.zip"
