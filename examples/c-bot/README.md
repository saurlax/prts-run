# C practice bot

The bot plays a full Stronghold-Protocol practice match using the PRTS API. It picks drafts, buys operators, places them and readies the board. Use a token with `eval:practice` scope.

## Build and run

Install a C11 compiler, pkg-config, libcurl 7.85 or newer and the json-c development library. From the repository root, run:

```sh
cc -std=c11 -O2 -Wall -Wextra -Werror examples/c-bot/bot.c \
  $(pkg-config --cflags --libs libcurl json-c) -o /tmp/prts-c-bot

export PRTS_API_URL=http://127.0.0.1:3000
# Set PRTS_API_KEY in your environment.
/tmp/prts-c-bot
```

The program sends `POST /api/v1/matches` and reads the initial observation. It submits one shortcut from `observation.digest.actions` per `/api/v1/matches/{id}/act` request and follows the returned decision until `done` is true. Its output contains the reported result metrics. The same loop is available in [Python](../python-bot/bot.py) with the standard library.
