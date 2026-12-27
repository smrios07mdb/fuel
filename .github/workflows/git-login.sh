#!/bin/bash
# git, signed in, for what is read from origin in a checkout that keeps no login (persist-credentials: false).
#   bash .github/workflows/git-login.sh fetch|ls-remote ...
# On GitHub it signs in with GH_TOKEN, the workflow's own token, and fails without one. On your own Mac git uses the
# Mac's own login. The token goes to git in the environment, for this one command: it is not saved, not on a command
# line and not in the log. It is sent with the first request, so GitHub checks it while the repository is public too.
set -euo pipefail

[ "${GITHUB_ACTIONS:-}" = true ] || exec git "$@"
if [ -z "${GH_TOKEN:-}" ]; then
  echo 'No GitHub login to read the repository with. Give this step GH_TOKEN: ${{ github.token }}.' >&2
  exit 1
fi

at="http.${GITHUB_SERVER_URL:-https://github.com}/.extraheader"
header="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"
# The two empty values drop any login that is set already, so a refused token fails and nothing else is tried.
if ! GIT_TERMINAL_PROMPT=0 GIT_CONFIG_COUNT=3 \
  GIT_CONFIG_KEY_0=credential.helper GIT_CONFIG_VALUE_0='' \
  GIT_CONFIG_KEY_1="$at" GIT_CONFIG_VALUE_1='' \
  GIT_CONFIG_KEY_2="$at" GIT_CONFIG_VALUE_2="$header" \
  git "$@"; then
  echo "git $1 failed, signed in with the workflow's token. If git says above that it could not sign in or found no repository, GitHub refused the login: the workflow needs 'permissions: contents: read'." >&2
  exit 1
fi
