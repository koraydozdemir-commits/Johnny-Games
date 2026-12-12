import { test } from "node:test";
import assert from "node:assert/strict";
import { asFriendsPedia, canShare, createFriends, shareKey } from "../pedia/friends.js";
import { starterCellRecord } from "../cell-format.js";

const storage = (v) => ({ getItem: () => v });
const signedIn = storage(JSON.stringify({ u: "me", token: "t" }));
const mine = { id: "cell:current", kind: "cell", owned: true, name: "Blob", record: starterCellRecord(), updatedAt: 5 };

test("only your own designs can be shared, keyed like the Global Sporepedia", () => {
  assert.equal(canShare(mine), true);
  assert.equal(canShare({ ...mine, owned: false }), false);
  assert.equal(canShare({ id: "planet:1:1", kind: "planet", owned: true }), false);
  assert.equal(shareKey(mine, "u1"), "u1|cell:current");
  assert.equal(shareKey({ ...mine, gid: "u2|x" }, "u1"), "u2|x");
});

test("a friend's list drops unknown kinds and unsafe pictures", () => {
  const p = asFriendsPedia([
    { id: 1, from: "sam", kind: "cell", name: "A", thumb: 'data:image/png;base64,AA" onerror="x', at: "2026-12-12T00:00:00Z" },
    { id: 2, from: "sam", kind: "empire", name: "B" },
  ]);
  assert.deepEqual(Object.keys(p.entries), ["friend:1"]);
  assert.equal(p.entries["friend:1"].thumb, null);
});

test("sharing, syncing a change, and checking a friend's design", async () => {
  const sent = [];
  let design = starterCellRecord();
  const fetcher = async (url, init) => {
    const b = JSON.parse(init.body);
    sent.push(b);
    const d = b.action === "spore_mine" ? { mine: [{ key: "u1|cell:current", at: 1 }] } : b.action === "spore_get" ? { kind: "cell", data: design } : { ok: true };
    return { ok: true, json: async () => d };
  };
  const f = createFriends({ universeId: "u1" }, fetcher, signedIn);
  await f.sync([mine]);
  assert.deepEqual(sent.map((b) => b.action), ["spore_mine", "spore_share"], "the newer design is sent again");
  assert.equal(f.isShared(mine), true);
  assert.deepEqual(await f.shareAll([mine]), { n: 0 });
  assert.ok((await f.open({ kind: "cell", remoteId: 1 })).record);
  design = { nope: 1 };
  await assert.rejects(f.open({ kind: "cell", remoteId: 1 }));
  const out = createFriends({ universeId: "u1" }, fetcher, storage(null));
  await assert.rejects(out.share(mine), /Sign in/);
});
