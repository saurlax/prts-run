#!/usr/bin/env python3
"""Play a complete PRTS practice match using only the Python standard library."""

import json
import os
import sys
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def choose(observation):
    """Choose one current shortcut, then read a fresh observation."""
    actions = observation["digest"]["actions"]
    context = observation["context"]
    if context["kind"] != "prep":
        return actions[0]["id"], True

    own = observation["private"]
    bench = {piece["uid"] for piece in own["hand"] if piece and piece["kind"] == "chess"}
    overflow = {piece["uid"] for piece in own["temp"] if piece}
    ready = next((action["id"] for action in actions if action["intent"]["t"] == "g.ready"), None)
    if ready and context["remaining"] <= 2:
        return ready, True

    def priority(intent):
        kind = intent["t"]
        if kind in ("g.choice", "g.offer"):
            return 0
        if kind == "g.move" and intent["to"]["area"] == "board" and intent.get("dir") == "RIGHT":
            if intent["uid"] in bench or intent["uid"] in overflow:
                return 1
        if kind == "g.buy" and own["shop"]["slots"][intent["slot"]]["kind"] == "chess":
            if own["deployCount"] < own["deployCap"]:
                return 2
        if not ready and kind in ("g.sell", "g.destroy") and intent["uid"] in overflow:
            return 3
        return 4 if kind == "g.ready" else 5

    action = min(actions, key=lambda action: priority(action["intent"]))
    if priority(action["intent"]) == 5:
        raise RuntimeError("The example policy found no supported action")
    return action["id"], action["intent"]["t"] == "g.ready"


def main():
    base = os.environ.get("PRTS_API_URL", "http://127.0.0.1:3000").rstrip("/")
    key = os.environ["PRTS_API_KEY"]
    opener = build_opener(NoRedirect())

    def post(path, body):
        request = Request(base + path, data=json.dumps(body).encode(), method="POST", headers={
            "Authorization": f"Bearer {key}", "Content-Type": "application/json",
        })
        try:
            with opener.open(request, timeout=35) as response:
                return json.load(response)
        except HTTPError as error:
            raise RuntimeError(f"HTTP {error.code}: {error.read().decode()}") from None

    state = post("/api/v1/matches", {"includeDigest": True, "difficulty": "ABYSS", "seed": 1234567})
    match_id = state["match"]["id"]
    path = f"/api/v1/matches/{match_id}/act"
    while not state.get("done"):
        observation = state["observation"]
        if observation["v"] != "sp-ai/1":
            raise RuntimeError("Unsupported observation protocol")
        action, done = choose(observation)
        state = post(path, {"v": "sp-ai/1", "id": observation["id"], "intents": [action], "done": done})

    print(json.dumps({"matchId": match_id, "status": state["match"]["status"], "metrics": state.get("metrics")}))
    if state["match"]["status"] != "finished":
        raise RuntimeError("The match ended without an official result")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, OSError, RuntimeError, ValueError) as error:
        sys.exit(str(error))
