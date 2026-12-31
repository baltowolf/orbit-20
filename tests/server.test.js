import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
test("private invitations, concurrency, restart and random queue", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "orbit-"));
  let child;
  async function start() {
    child = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "3189", DB: join(dir, "test.sqlite") },
    });
    await Promise.race([
      once(child.stdout, "data"),
      once(child, "exit").then(() => {
        throw Error("server failed");
      }),
    ]);
  }
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, "exit");
    }
    rmSync(dir, { recursive: true, force: true });
  });
  await start();
  async function send(i, op, body = {}) {
    const r = await fetch("http://127.0.0.1:3189/api", {
      method: "POST",
      headers: { Authorization: "Bearer " + String(i).repeat(64) },
      body: JSON.stringify({ op, ...body }),
    });
    return r.json();
  }
  const [{ code, id }] = await send(1, "invite");
  assert.ok((await send(1, "join", { code })).error);
  const [{ g, v }] = await send(2, "join", { code });
  assert.ok(!g.deck && g.hands[0].every((c) => c === null));
  const input = { id, v, action: { stop: true } };
  assert.ok((await send(2 - g.turn, "play", input)).error);
  const saved = await send(1 + g.turn, "play", input);
  assert.equal(saved[0].v, v + 1);
  assert.ok((await send(1 + g.turn, "play", input)).error);
  child.kill();
  await once(child, "exit");
  await start();
  assert.deepEqual(await send(1 + g.turn, "list"), saved);
  await send(2, "random");
  const all = await send(1, "random");
  assert.equal(all.length, 2);
  assert.ok(all.every((x) => !x.waiting));
  assert.deepEqual(await send(3, "list"), []);
});
