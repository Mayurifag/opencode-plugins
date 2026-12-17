import { parse } from "editorconfig";
import { open } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const fileHeader = /^\*\*\* (Add|Update|Delete) File:\s*(.+?)\s*$/;
const moveHeader = /^\*\*\* Move to:\s*(.+?)\s*$/;

async function finalNewline(path, remove = false) {
  const file = await open(path, remove ? "r+" : "r");
  try {
    const { size } = await file.stat();
    if (!size) return false;
    const tail = Buffer.alloc(Math.min(size, 2));
    const { bytesRead } = await file.read(
      tail,
      0,
      tail.length,
      size - tail.length,
    );
    if (bytesRead !== tail.length || tail.at(-1) !== 0x0a) return false;
    if (remove) await file.truncate(size - (tail.at(-2) === 0x0d ? 2 : 1));
    return true;
  } finally {
    await file.close();
  }
}

export default {
  id: "local.preserve-eof",
  async setup(ctx) {
    const { directory, project } = ctx.location;
    const root =
      dirname(project.directory) === project.directory
        ? directory
        : project.directory;
    const pending = new Map();
    const callKey = (event) => `${event.sessionID}:${event.id}`;
    const repoPath = (value) => {
      const file =
        value.startsWith("~/") || value.startsWith(`~${sep}`)
          ? join(homedir(), value.slice(2))
          : resolve(directory, value);
      const rel = relative(root, file);
      if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return;
      return file;
    };

    await ctx.tool.hook("execute.before", async (event) => {
      if (event.tool !== "patch" || typeof event.input?.patchText !== "string")
        return;
      const key = callKey(event);
      const sources = new Map();
      const lines = event.input.patchText.split(/\r?\n/);
      pending.delete(key);
      for (let index = 0; index < lines.length; index++) {
        const match = lines[index].match(fileHeader);
        if (!match) continue;
        const source = repoPath(match[2]);
        const original = sources.has(source) ? sources.get(source) : source;
        sources.delete(source);
        if (match[1] === "Delete") continue;
        const move =
          match[1] === "Update"
            ? lines[index + 1]?.match(moveHeader)
            : undefined;
        const target = move ? repoPath(move[1]) : source;
        if (!target) continue;
        if (!source) sources.delete(target);
        else sources.set(target, match[1] === "Add" ? null : original);
      }
      const targets = [];
      for (const [target, source] of sources) {
        const setting = (await parse(target)).insert_final_newline;
        if (setting === true) continue;
        try {
          if (setting === false || (source && !(await finalNewline(source))))
            targets.push(target);
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
      if (targets.length) pending.set(key, targets);
    });

    await ctx.tool.hook("execute.after", async (event) => {
      if (event.tool !== "patch") return;
      const key = callKey(event);
      const targets = pending.get(key);
      pending.delete(key);
      if (!targets || event.status !== "completed") return;
      for (const file of targets) await finalNewline(file, true);
    });
    return () => pending.clear();
  },
};
