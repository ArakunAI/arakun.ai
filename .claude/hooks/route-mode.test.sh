#!/bin/sh
# shellcheck disable=SC2016 # the cases are messages as text, for the hook to read
# Checks route-mode.sh and routes.tsv: run it after changing either, or a skill.
dir=$(dirname "$0")
hook="$dir/route-mode.sh"
root=$(cd "$dir/../.." && pwd)
fail=0

# route <want> <message>: want is the route name, or - for no route line.
route() {
  got=$(jq -n --arg p "$2" '{prompt: $p}' | "$hook" | sed -n 's/^Route: the `\([a-z-]*\)` skill.*/\1/p')
  [ -n "$got" ] || got=-
  if [ "$got" != "$1" ]; then
    printf 'want %s, got %s: %s\n' "$1" "$got" "$2"
    fail=1
  fi
}

# Each mode, from the way people ask.
route lfg 'lfg: the download button shows the wrong version'
route lfg 'fix the changelog end to end'
route ci-red 'CI is failing on my PR'
route ci-red 'the deploy failed'
route pr-feedback 'cubic left three comments'
route pr-feedback 'address the review comments on #320'
route handoff 'I need to stop for today'
route site-release 'v0.38.0 is out, update the site'
route site-release 'bump the version'
route docs 'update the docs for the new release'
route docs 'the docs are out of date'
route docs 'the changelog entry has a typo'
route docs 'add a docs page about the inbox'
route docs 'fix the table in the docs/install page'
route blog-post 'write a blog post about the benchmark'
route blog-post 'new cover art for the post'
route worker 'the contact form should rate limit harder'
route worker 'add a redirect from /pricing to /pro'
route preview 'check the preview url'
route new-page 'add a page for the server'
route new-page 'the og image of /about is wrong'
route tdd 'test-first: parse the release entry'
route anti-slop 'this hero copy sounds like AI slop'
route design-review 'the hero looks cramped on mobile'
route design-review 'check it in the light theme'
route design-system 'add a color token for warnings'
route design-ui 'design a new section for the home page'
route design-ui 'make a mockup of the pricing page'
route debug 'the download page shows a 500'
route debug 'search does not work in Safari'
route refactor 'refactor the docs pipeline'
route review 'review PR #320'
route deps 'update the dependencies'
route deps 'pnpm add zod'
route web-perf 'the home page is slow'
route web-perf 'improve the LCP'
route site-copy 'reword the headline'
route site-copy 'Vale flags this word'
route triage 'triage the website issues'
route spike 'spike a 3D hero'
route plan 'how should we structure the pricing work?'
route explore 'how does the changelog sync work?'
route explore 'where is the theme switch?'

# Narrow routes win over broad ones.
route lfg 'lfg: the docs page crashes'
route docs 'update the docs for v0.38.0'
route pr-feedback 'cubic says this is wrong'

# Whole words only.
route - 'the debug panel'
route - 'open the uikit sample'
route - 'the debugger panel'

# Nothing to route.
route - 'thanks'
route - 'ok'
route - ''
route - '/simplify'
route - '/lfg do it'
route - '<agent-message from="a1">Report: then hand off to design-system</agent-message>'
route - '<task-notification><summary>Agent "lfg run" finished</summary></task-notification>'
route - '[SYSTEM NOTIFICATION - NOT USER INPUT] the build failed'

# mode: forces a route, or turns routing off.
route tdd 'mode: tdd fix the crash'
route explore 'MODE: explore what is this'
route - 'mode: none the sidebar crashes'
got=$(jq -n '{prompt: "mode: banana"}' | "$hook")
case $got in
*'not a mode here'*) ;;
*)
  echo "want an unknown-mode line for mode: banana, got: $got"
  fail=1
  ;;
esac

# Curly apostrophes, as phones type them.
# shellcheck disable=SC1112 # the curly quote is the case under test
route debug 'it doesn’t work'

# Never blocks: bad input still exits 0.
printf 'not json' | "$hook" >/dev/null 2>&1 || {
  echo 'exits non-zero on bad input'
  fail=1
}

# Every route is a skill whose name matches its folder, and the table lists it.
table=$("$hook" --table)
for name in $("$hook" --names); do
  skill="$root/.claude/skills/$name/SKILL.md"
  if [ ! -f "$skill" ]; then
    echo "route $name has no skill at .claude/skills/$name/SKILL.md"
    fail=1
  elif ! sed -n '2p' "$skill" | grep -qx "name: $name"; then
    echo "$skill: line 2 is not 'name: $name'"
    fail=1
  fi
  case $table in *"\`$name\`"*) ;; *)
    echo "the --table output misses $name"
    fail=1
    ;;
  esac
  grep -q "\`$name\`" "$root/AGENTS.md" || {
    echo "AGENTS.md does not name the $name mode"
    fail=1
  }
done

# Every skill is reachable: each one has a route.
for skill in "$root"/.claude/skills/*/SKILL.md; do
  name=$(basename "$(dirname "$skill")")
  "$hook" --names | grep -qx "$name" || {
    echo "the $name skill has no route in routes.tsv"
    fail=1
  }
done

[ "$fail" = 0 ] && echo "route-mode: all checks passed"
exit "$fail"
