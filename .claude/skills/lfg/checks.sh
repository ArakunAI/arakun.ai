#!/bin/sh
# Prints the checks from "Before you commit" in AGENTS.md that apply to what this
# branch changed, so every mode runs the same ones. With --run it also runs them, in
# order, and stops at the first that fails.
#
#   sh .claude/skills/lfg/checks.sh          # print them
#   sh .claude/skills/lfg/checks.sh --run    # run them
#
# "Changed" is everything since the branch left origin/main, committed or not, plus
# untracked files.
root=$(git rev-parse --show-toplevel) || exit 1
cd "$root" || exit 1

base=$(git merge-base origin/main HEAD 2>/dev/null) || base=HEAD
files=$({
  git diff --name-only "$base"
  git ls-files --others --exclude-standard
} | sort -u)
[ -n "$files" ] || {
  echo "Nothing changed since origin/main."
  exit 0
}

has() { printf '%s\n' "$files" | grep -Eq "$1"; }
cmds=""
add() { cmds="$cmds$1
"; }
note() { echo "note: $1"; }

# The site: anything that reaches the build.
if has '^(src|vite|public|content|docs)/|^(package\.json|pnpm-lock\.yaml|tsconfig\.json|vite\.config\.ts|cloudflare\.config\.ts|biome\.jsonc|workers-bundle-check\.config\.ts)$'; then
  add "pnpm install --frozen-lockfile"
  add "pnpm typecheck"
  add "pnpm check"
  add "pnpm test"
  add "pnpm build"
  add "pnpm exec cf deploy --prebuilt --dry-run"
elif has '\.(ts|tsx|js|json|jsonc|css)$'; then
  add "pnpm check"
fi
has '^package\.json$' && note "package.json changed: commit pnpm-lock.yaml, and say in the pull request why each new package is needed (no GPL, LGPL or AGPL; it must run on Workers)."
# arakun-live: its own project with its own lockfile.
if has '^live/'; then
  add "pnpm --dir live install --frozen-lockfile"
  add "(cd live && pnpm exec cf deploy --dry-run && pnpm exec cf deploy --dry-run --mode production)"
fi

# Prose: the docs, the blog and Markdown files.
if has '^(docs|content)/.*\.mdx?$|\.md$'; then
  if command -v vale >/dev/null 2>&1; then
    add "vale sync"
    add "PATH=\"\$PWD/node_modules/.bin:\$PATH\" vale docs content *.md"
  else
    note "docs, blog or Markdown changed: install Vale (brew install vale) and run it; CI runs it on the pull request."
  fi
fi
if has '^docs/'; then
  add "(cd docs && npx mint validate)"
  add "(cd docs && npx mint broken-links)"
  has '^docs/docs\.json$|^src/site\.ts$' && note "docs/docs.json or src/site.ts changed: each variable in docs.json must equal its match in src/site.ts, or the build fails."
fi
has '^docs/.*\.mdx$|^src/components/docs-mdx\.tsx$' && note "a docs page or component changed: Mintlify renders these too; use only the components in docs/.mintlify/AGENTS.md."

# Workflows and scripts.
if has '^\.github/|^\.depot/'; then
  if command -v zizmor >/dev/null 2>&1; then add "zizmor .github .depot/workflows/*.yml"; else note "workflows changed: run zizmor .github .depot/workflows/*.yml (brew install zizmor); pin every action to a full SHA."; fi
fi
if has '^\.claude/'; then
  add "sh .claude/hooks/route-mode.test.sh"
fi
if [ -x "$HOME/.qlty/bin/qlty" ]; then
  add "\"\$HOME/.qlty/bin/qlty\" check"
elif command -v qlty >/dev/null 2>&1; then
  add "qlty check"
else
  note "install Qlty (curl https://qlty.sh | bash) and run qlty check; Qlty Cloud runs it on the pull request."
fi

# A visible change needs screenshots in both themes.
has '^(src/(routes|components)/|src/styles\.css|src/vote\.css|public/)' && note "a visible change: before and after screenshots in both themes and on a narrow screen (the design-review skill), uploaded with tools/pr-assets.sh."

if [ -z "$cmds" ]; then
  echo "No local checks for these files; CI covers them."
  exit 0
fi

if [ "${1:-}" != --run ]; then
  printf '%s' "$cmds"
  exit 0
fi

# One command per line; a for loop, not a pipe, so a failure ends the script.
IFS='
'
for c in $cmds; do
  echo "+ $c"
  sh -c "$c" || {
    echo "FAILED: $c"
    exit 1
  }
done
