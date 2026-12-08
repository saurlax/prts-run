import assert from "node:assert/strict";
import test from "node:test";

import { spectatorAccess } from "./spectator-access";

const policies = [
  { kind: "ranked", agent: "public", visible: [true, true, true], seed: [false, false, false] },
  { kind: "ranked", agent: "private", visible: [false, false, true], seed: [false, false, false] },
  { kind: "ranked", agent: "archived", visible: [false, false, true], seed: [false, false, false] },
  { kind: "ranked", agent: "deleted", visible: [false, false, true], seed: [false, false, false] },
  { kind: "practice", agent: "public", visible: [false, false, true], seed: [false, false, true] },
  { kind: "practice", agent: "private", visible: [false, false, true], seed: [false, false, true] },
  { kind: "practice", agent: "archived", visible: [false, false, true], seed: [false, false, true] },
  { kind: "practice", agent: "deleted", visible: [false, false, true], seed: [false, false, true] },
] as const;
const agents = {
  public: { isPublic: true, archivedAt: null },
  private: { isPublic: false, archivedAt: null },
  archived: { isPublic: true, archivedAt: new Date() },
  deleted: null,
};
const viewers = [null, { id: "another-user" }, { id: "owner" }];

for (const { kind, agent, visible, seed } of policies) {
  test(`${kind} matches for a ${agent} agent follow the visibility policy at either status`, () => {
    for (const status of ["active", "finished"] as const) {
      for (const verificationTier of ["api_self_reported", "sandbox_verified", null]) {
        const subject = { kind, status, userId: "owner", agent: agents[agent], verificationTier };
        const access = viewers.map(viewer => spectatorAccess(viewer, subject));
        assert.deepEqual(access.map(item => item.visible), visible);
        assert.deepEqual(access.map(item => item.canSeeSeed), verificationTier === "sandbox_verified" ? [false, false, false] : seed);
        assert.deepEqual(access.map(item => item.canSpectate), verificationTier === "sandbox_verified" ? [false, false, false] : visible);
        assert.deepEqual(access.map(item => item.spectateReason),
          visible.map(allowed => allowed ? verificationTier === "sandbox_verified" ? "sandbox_verified" : null : "not_visible"));
      }
    }
  });
}
