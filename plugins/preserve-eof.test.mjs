import assert from "node:assert/strict";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import plugin from "./preserve-eof.js";

const directory = await mkdtemp(join(tmpdir(), "opencode-eof-test-"));
try {
  await writeFile(join(directory, ".editorconfig"), "root = true\n[*.txt]\ninsert_final_newline = false\n[*.md]\ninsert_final_newline = true\n");
  const hooks = {};
  const cleanup = await plugin.setup({
    location: { directory, project: { directory } },
    tool: { hook: async (name, callback) => { hooks[name] = callback; } },
  });
  for (const [name, initial, output, expected, status] of [
    ["old.txt", "old", "new\n", "new", "completed"],
    ["existing.txt", "old\n", "new\n", "new", "completed"],
    ["plain", "old\n", "new\n", "new\n", "completed"],
    ["windows.txt", "old", "new\r\n", "new", "completed"],
    ["keep.md", "old", "new\n", "new\n", "completed"],
    ["new.txt", undefined, "new\n", "new", "completed"],
    ["failed.txt", "old", "old\n", "old\n", "error"],
  ]) {
    const file = join(directory, name);
    if (initial !== undefined) await writeFile(file, initial);
    const event = {
      tool: "patch", sessionID: "check", id: name,
      input: { patchText: [
        "*** Begin Patch",
        ...(initial === undefined
          ? [`*** Add File: ${name}`]
          : [`*** Update File: ${name}`, "@@", "-old"]),
        "+new",
        "*** End Patch",
      ].join("\n") },
    };
    await hooks["execute.before"](event);
    await writeFile(file, output);
    await hooks["execute.after"]({ ...event, status });
    assert.equal(await readFile(file, "utf8"), expected, name);
  }
  const source = join(directory, "source");
  const target = join(directory, "target");
  await writeFile(source, "old");
  const move = {
    tool: "patch", sessionID: "check", id: "move",
    input: { patchText: [
      "*** Begin Patch",
      "*** Update File: source",
      "@@",
      "-old",
      "+middle",
      "*** Update File: source",
      "*** Move to: target",
      "@@",
      "-middle",
      "+new",
      "*** End Patch",
    ].join("\n") },
  };
  await hooks["execute.before"](move);
  await writeFile(source, "new\n");
  await rename(source, target);
  await hooks["execute.after"]({ ...move, status: "completed" });
  assert.equal(await readFile(target, "utf8"), "new");
  cleanup();
  console.log("preserve-eof: update, move, CRLF, EditorConfig, add, and failed patch checks passed");
} finally {
  await rm(directory, { recursive: true, force: true });
}
