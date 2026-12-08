import assert from "node:assert/strict";
import test from "node:test";

import { getSpectatorCatalog } from "./spectator-catalog";

test("catalog and three board orientations come from the version's authored data", async () => {
  const { boardLayout, catalog } = await getSpectatorCatalog("act3autochess@V3_1_1", "solo", "NORMAL", "act3autochess_m01");
  const { fields, rowStart, colStart } = boardLayout;
  assert.equal(fields.normal[9 - rowStart][2 - colStart].terrain, "goal");
  assert.equal(fields.bossR[9 - rowStart][2 - colStart].terrain, "goal");
  assert.notDeepEqual(fields.normal, fields.bossL);
  assert.ok(catalog.operators.some(row => row.profession && /[\u3400-\u9fff]/.test(row.name)));
  assert.ok(catalog.items.length && catalog.bonds.some(row => row.thresholds.length) && catalog.enemies.length);
});

test("missing stage keeps a board window and catalog with unknown terrain", async () => {
  const { boardLayout, catalog } = await getSpectatorCatalog("act3autochess@V3_1_1", "solo", "NORMAL", null);
  assert.equal(boardLayout.name, null);
  const tiles = boardLayout.fields.normal.flat();
  assert.equal(tiles.length, 44);
  assert.ok(tiles.every(tile => tile.terrain === "unknown" && tile.deployable === null));
  assert.ok(catalog.operators.length);
});
