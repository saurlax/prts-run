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


def buy_batch(observation):
    """Buy affordable slots once, reserving space and intents for the next batch."""
    own = observation["private"]
    funds = own["funds"]
    free_slots = own["hand"].count(None)
    vacancies = own["deployCap"] - own["deployCount"]
    bench_count = sum(piece["kind"] == "chess" for piece in observation["digest"]["bench"])
    operators_needed = max(0, vacancies - bench_count)
    limit = min(4, observation["context"]["remaining"] - 2)
    purchases = []
    bought_item = False
    for action in observation["digest"]["actions"]:
        if len(purchases) >= limit or free_slots <= 0:
            break
        intent = action["intent"]
        if intent["t"] != "g.buy":
            continue
        slot = own["shop"]["slots"][intent["slot"]]
        if slot["price"] > funds:
            continue
        if slot["kind"] == "chess":
            if operators_needed == 0:
                continue
            operators_needed -= 1
        else:
            if bought_item or own["deployCount"] + bench_count + len(purchases) == 0:
                continue
            bought_item = True
        funds -= slot["price"]
        free_slots -= 1
        purchases.append(action["id"])
    return purchases


def deploy_and_equip(observation):
    """Reserve distinct tiles, then equip each item and target at most once."""
    digest = observation["digest"]
    own = observation["private"]
    actions = digest["actions"]
    ready = next((action["id"] for action in actions if action["intent"]["t"] == "g.ready"), None)
    limit = observation["context"]["remaining"] - (ready is not None)
    reserve = own["deployCap"] - own["deployCount"]
    bench = {piece["uid"] for piece in digest["bench"] + digest["overflow"] if piece["kind"] == "chess"}
    deployed = {piece["uid"] for piece in digest["board"] if piece["kind"] == "chess"}
    reserved_tiles = set()
    intents = []
    for target in digest["deployTargets"]:
        if len(intents) >= min(reserve, limit):
            break
        uid = target["uid"]
        if uid not in bench:
            continue
        tile = next((tuple(tile) for tile in target["tiles"] if tuple(tile) not in reserved_tiles), None)
        if tile is None:
            continue
        row, col = tile
        intents.append({"t": "g.move", "uid": uid, "to": {"area": "board", "row": row, "col": col}, "dir": "RIGHT"})
        reserved_tiles.add(tile)
        deployed.add(uid)

    equipped_items = set()
    equipped_targets = set()
    for action in actions:
        if len(intents) >= limit:
            break
        intent = action["intent"]
        if intent["t"] != "g.equip":
            continue
        item, target = intent["itemUid"], intent["targetUid"]
        if target in deployed and item not in equipped_items and target not in equipped_targets:
            intents.append(action["id"])
            equipped_items.add(item)
            equipped_targets.add(target)

    if ready:
        return [*intents, ready], True
    if not intents:
        overflow = {piece["uid"] for piece in digest["overflow"]}
        intents = [action["id"] for action in actions
                   if action["intent"]["t"] in ("g.sell", "g.destroy") and action["intent"]["uid"] in overflow][:limit]
    if not intents:
        raise RuntimeError("The example policy found no supported action")
    return intents, False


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

    # Omitting both digest options selects compact mode.
    state = post("/api/v1/matches", {"difficulty": "ABYSS", "seed": 1234567})
    match_id = state["match"]["id"]
    path = f"/api/v1/matches/{match_id}/act"
    purchase_round = None
    while not state.get("done"):
        observation = state["observation"]
        if observation["v"] != "sp-ai/1":
            raise RuntimeError("Unsupported observation protocol")
        context = observation["context"]
        actions = observation["digest"]["actions"]
        if context["kind"] != "prep":
            intents, done = [actions[0]["id"]], True
        else:
            choice = next((action["id"] for action in actions if action["intent"]["t"] in ("g.choice", "g.offer")), None)
            if choice:
                intents, done = [choice], False
            else:
                purchases = buy_batch(observation) if purchase_round != context["round"] else []
                if purchases:
                    intents, done = purchases, False
                    purchase_round = context["round"]
                else:
                    intents, done = deploy_and_equip(observation)
        state = post(path, {"v": "sp-ai/1", "id": observation["id"], "intents": intents, "done": done})

    print(json.dumps({"matchId": match_id, "status": state["match"]["status"], "metrics": state.get("metrics")}))
    if state["match"]["status"] != "finished":
        raise RuntimeError("The match ended without an official result")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, OSError, RuntimeError, ValueError) as error:
        sys.exit(str(error))
