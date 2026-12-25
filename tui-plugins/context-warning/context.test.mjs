import assert from "node:assert/strict";
import test from "node:test";
import { highContextPercent } from "./context.mjs";

test("context warnings use only the last measured reply after compaction and before undo", () => {
  const model = { id: "demo", providerID: "provider", limit: { context: 100 } };
  const reply = (input) => ({
    type: "assistant",
    model,
    tokens: { input, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  });
  const messages = [
    reply(80),
    { type: "compaction", status: "failed" },
    { type: "assistant" },
    { id: "summary", type: "compaction", status: "completed" },
    { id: "next", type: "user" },
    reply(85),
    { id: "later", type: "user" },
    reply(79),
  ];
  assert.equal(highContextPercent(messages, [model]), undefined);
  assert.equal(highContextPercent(messages, [model], "later"), 85);
  assert.equal(highContextPercent(messages, [model], "next"), undefined);
  assert.equal(highContextPercent(messages, [model], "summary"), 80);
  assert.equal(highContextPercent(messages, [model], "missing"), undefined);
});
