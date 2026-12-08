import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { boardTileOf, buildDeployMap, fieldTile, FIELD } from "../../engine/stronghold-protocol/server/match/board.js";
import { GEO } from "../../engine/stronghold-protocol/shared/constants.js";
import { versionById } from "../../engine/stronghold-protocol/shared/versions.js";
import { ApiError } from "@/lib/api-response";
import { evalEngine } from "@/lib/eval-engine";
import type { DeployField } from "@/lib/match-frames";

type Named = { id: string; name: string };
type Operator = Named & { profession: string | null; tier: number | null; elite: boolean };
type Bond = Named & { thresholds: number[] };
export type SpectatorCatalog = {
  operators: Operator[]; items: Named[]; bonds: Bond[]; enemies: Named[]; bosses: Named[]; summons: Named[];
};

type Tile = { tileKey: string; height: string; buildable: string; groundPassable: boolean };
type Route = Array<[number, number]>;
type Stage = { name: string; rows: string[]; tiles: Record<string, Tile>;
  groundPaths?: Record<string, Route>; groundPathsWithDevices?: Record<string, Route> };
type VersionData = { catalog: SpectatorCatalog; stages: Record<string, Stage> };
type BoardTile = {
  terrain: "ground" | "high" | "road" | "spawn" | "goal" | "blocked" | "water" | "unknown";
  terrainId: string | null; groundPassable: boolean | null;
  deployable: "melee" | "ranged" | null;
};
export type SpectatorBoardLayout = {
  stageId: string | null; name: string | null; rowStart: number; colStart: number;
  fields: Record<DeployField, BoardTile[][]>;
  routes?: Record<DeployField, Route[]>;
};

type CatalogRow = {
  id: string; name: string; nameZh?: string; profession?: string; class?: string;
  thresholds?: number[]; tier?: number; isGolden?: boolean; elite?: boolean;
};
const localCache = new Map<string, Promise<VersionData | null>>();
const emptyCatalog: SpectatorCatalog = { operators: [], items: [], bonds: [], enemies: [], bosses: [], summons: [] };
const named = ({ id, name, nameZh }: CatalogRow) => ({ id, name: nameZh ?? name ?? id });
const operator = (row: CatalogRow) => ({ ...named(row), profession: row.profession ?? row.class ?? null,
  tier: row.tier ?? null, elite: row.elite ?? row.isGolden ?? false });
const bond = (row: CatalogRow) => ({ ...named(row), thresholds: row.thresholds ?? [] });

function localData(gameVersion: string) {
  const version = versionById(gameVersion);
  if (!version) return Promise.resolve(null);
  const existing = localCache.get(gameVersion);
  if (existing) return existing;
  const { dir } = version;

  async function data<T>(file: string) {
    return JSON.parse(await readFile(join(process.cwd(), "engine/stronghold-protocol/data", dir, file), "utf8")) as T;
  }
  async function rows(file: string) {
    return Object.entries(await data<Record<string, Omit<CatalogRow, "id">>>(file))
      .map(([id, value]) => ({ ...value, id }));
  }

  const result = Promise.all([
    data<Record<string, Stage>>("stages.json"), rows("chess.json"), rows("items.json"), rows("bonds.json"),
    rows("enemies.json"), rows("bosses.json"), rows("tokens.json"),
  ]).then(([stages, operators, items, bonds, enemies, bosses, summons]) => ({
    stages,
    catalog: { operators: operators.map(operator), items: items.map(named), bonds: bonds.map(bond),
      enemies: enemies.map(named), bosses: bosses.map(named), summons: summons.map(named) },
  }), (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") {
      localCache.delete(gameVersion);
      throw error;
    }
    return null;
  });
  localCache.set(gameVersion, result);
  return result;
}

async function knowledgeCatalog(gameVersion: string, gameMode: string, difficulty: string): Promise<SpectatorCatalog> {
  try {
    const pack = await evalEngine.knowledge(gameVersion, gameMode, difficulty);
    const rows = (key: string): CatalogRow[] => Array.isArray(pack[key]) ? pack[key] : [];
    return { ...emptyCatalog, operators: rows("operators").map(operator), items: rows("items").map(named),
      bonds: rows("bonds").map(bond), enemies: rows("enemies").map(named), bosses: rows("bosses").map(named) };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return emptyCatalog;
  }
}

function fieldRoutes(stage: Stage | null, field: DeployField, c0: number): Route[] {
  const routes = new Map<string, Route>();
  for (const path of Object.values(stage?.groundPathsWithDevices ?? stage?.groundPaths ?? {})) {
    let segment: Route = [];
    const append = () => {
      if (segment.length > 1) routes.set(JSON.stringify(segment), segment);
    };
    for (const [stageRow, stageCol] of path) {
      const [row, col] = boardTileOf(field, stageRow, stageCol);
      if (row >= FIELD.r0 && row <= FIELD.r1 && col >= c0 && col <= FIELD.c1) segment.push([row, col]);
      else {
        append();
        segment = [];
      }
    }
    append();
  }
  return [...routes.values()];
}

function boardLayout(stageId: string | null, stage: Stage | null): SpectatorBoardLayout {
  const { r0, r1, c1 } = FIELD;
  const { c0 } = GEO.NORMAL_RECT;
  function field(deployField: DeployField): BoardTile[][] {
    const deploy = stage && buildDeployMap(stage, { field: deployField });
    return Array.from({ length: r1 - r0 + 1 }, (_, r) => Array.from({ length: c1 - c0 + 1 }, (_, c) => {
      const row = r0 + r;
      const col = c0 + c;
      const [sr, sc] = fieldTile(deployField, row, col);
      const glyph = stage?.rows[sr]?.[sc];
      const tile = glyph ? stage?.tiles[glyph] : undefined;
      return { terrain: terrainOf(tile), terrainId: tile?.tileKey ?? null, groundPassable: tile?.groundPassable ?? null,
        deployable: deploy?.get(`${row},${col}`) ?? null };
    }));
  }
  return { stageId, name: stage?.name ?? null, rowStart: r0, colStart: c0,
    fields: { normal: field("normal"), bossL: field("bossL"), bossR: field("bossR") },
    routes: { normal: fieldRoutes(stage, "normal", c0), bossL: fieldRoutes(stage, "bossL", c0), bossR: fieldRoutes(stage, "bossR", c0) } };
}

function terrainOf(tile?: Tile): BoardTile["terrain"] {
  if (!tile) return "unknown";
  switch (tile.tileKey) {
    case "tile_start": return "spawn";
    case "tile_end": return "goal";
    case "tile_road": return "road";
    case "tile_deepsea": case "tile_deepwater": case "tile_water": return "water";
    case "tile_forbidden": return "blocked";
    default: return tile.height === "HIGH" ? "high" : "ground";
  }
}

export async function getSpectatorCatalog(gameVersion: string, gameMode: string, difficulty: string, stageId: string | null) {
  const local = await localData(gameVersion);
  const stage = local && stageId && Object.hasOwn(local.stages, stageId) ? local.stages[stageId] : null;
  return {
    catalog: local?.catalog ?? await knowledgeCatalog(gameVersion, gameMode, difficulty),
    boardLayout: boardLayout(stageId, stage),
  };
}
