#!/bin/sh
# Run by .husky/commit-msg with the message file. AI attribution never lands in
# the history: its co-author and "Generated with" lines are dropped, any other
# mention refuses the commit. A human co-author line is kept.
message="$1"

grep -v -i -E '^[[:space:]]*(co-authored-by:|.*generated (with|by) ).*(claude|anthropic)' "$message" > "$message.tmp"
mv "$message.tmp" "$message"

# CLAUDE.md and .claude/ are file names in this repository, not attribution.
if sed -e '/^#/d' -e 's/CLAUDE\.md//g' -e 's#\.claude/##g' "$message" | grep -q -i -E 'claude|anthropic|heyteam'; then
  echo "Refused: the commit message mentions Claude, Anthropic or Heyteam." >&2
  exit 1
fi
