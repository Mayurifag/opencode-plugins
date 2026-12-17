import assert from "node:assert/strict";
import test from "node:test";
import { applyEvent, createTracker } from "./awake.js";

test("background shells keep the Mac awake after their session finishes", () => {
  let active;
  const tracker = createTracker((value) => {
    active = value;
  });
  const send = (type, data) => applyEvent(tracker, { type, data });
  const sessionID = "ses_build";
  send("session.execution.started", { sessionID });
  for (const id of ["build", "check"])
    send("shell.created", { info: { id, status: "running", metadata: { sessionID } } });
  send("session.execution.succeeded", { sessionID });
  assert.equal(active, true);
  send("shell.exited", { id: "build", status: "exited" });
  assert.equal(active, true);
  send("shell.exited", { id: "check", status: "killed" });
  assert.equal(active, false);
});
