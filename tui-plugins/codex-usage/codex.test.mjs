import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createUsagePoller } from "./codex.mjs";

test("quota reads follow the last visible view and cancel stale results", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const renderer = new EventEmitter();
  const reads = [];
  const updates = [];
  const poller = createUsagePoller(renderer, (rows) => updates.push(rows), (signal) => {
    const read = Promise.withResolvers();
    reads.push({ signal, ...read });
    return read.promise;
  });
  t.mock.timers.tick(60_000);
  renderer.emit("blur");
  const home = poller.mount();
  t.mock.timers.tick(60_000);
  assert.equal(reads.length, 0);
  renderer.emit("focus");
  const sidebar = poller.mount();
  t.mock.timers.tick(60_000);
  assert.equal(reads.length, 1);
  home();
  assert.equal(reads[0].signal.aborted, false);
  renderer.emit("blur");
  assert.equal(reads[0].signal.aborted, true);
  renderer.emit("focus");
  t.mock.timers.tick(0);
  reads[1].resolve([{ primary: { usedPercent: 40 } }]);
  reads[0].resolve([]);
  await Promise.resolve();
  assert.equal(updates.length, 1);
  assert.match(updates[0][0], /60% left/);
  sidebar();
  t.mock.timers.tick(120_000);
  assert.equal(reads.length, 2);
  const unmount = poller.mount();
  t.mock.timers.tick(0);
  unmount();
  assert.equal(reads[2].signal.aborted, true);
  poller.mount();
  t.mock.timers.tick(0);
  poller.dispose();
  assert.equal(reads[3].signal.aborted, true);
  assert.equal(renderer.listenerCount("focus"), 0);
  assert.equal(renderer.listenerCount("blur"), 0);
});

test("quota retries survive view switches and run every two minutes", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  let calls = 0;
  const poller = createUsagePoller(new EventEmitter(), () => {}, async () => {
    if (++calls <= 5) throw new Error("Offline");
    return [];
  });
  const tick = async (ms) => {
    t.mock.timers.tick(ms);
    await Promise.resolve();
  };
  let unmount = poller.mount();
  await tick(0);
  for (let count = 1; count <= 7; count++) {
    await tick(60_000);
    if (count % 2 === 0) {
      unmount();
      unmount = poller.mount();
    }
    await tick(59_999);
    assert.equal(calls, count);
    await tick(1);
    assert.equal(calls, count + 1);
  }
  unmount();
  poller.dispose();
});
