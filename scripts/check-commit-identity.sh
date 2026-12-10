#!/bin/sh
# Run by .husky/pre-commit. Any contributor may commit under their own name, but
# never under a work (Heyteam) or AI identity, and the maintainer's address only
# under his GitHub name: GitHub attributes a commit by its address.
MAINTAINER="LucasLaurens <lucaslaurens.74@gmail.com>"

for ident in "$(git var GIT_AUTHOR_IDENT)" "$(git var GIT_COMMITTER_IDENT)"; do
  who="${ident% * *}"
  case "$(printf '%s' "$who" | tr '[:upper:]' '[:lower:]')" in
    *heyteam* | *claude* | *anthropic*)
      echo "Refused: work or AI commit identity: $who" >&2
      exit 1
      ;;
  esac
  case "$who" in
    *"<lucaslaurens.74@gmail.com>")
      if [ "$who" != "$MAINTAINER" ]; then
        echo "Refused: the maintainer's address commits as $MAINTAINER, got: $who" >&2
        exit 1
      fi
      ;;
  esac
done
