import { writeSync } from "node:fs";
import { hostname } from "node:os";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { Plugin } from "@opencode/plugin/tui";
import { createEffect, onCleanup } from "solid-js";

function userVariable(name: string, value: string) {
  return `\x1b]1337;SetUserVar=${name}=${Buffer.from(value).toString("base64")}\x07`;
}

function reportDirectory(directory: string) {
  const url = pathToFileURL(directory);
  url.hostname = hostname();
  const folder = (basename(directory) || "/").replace(/\p{Cc}/gu, "");
  writeSync(
    process.stdout.fd,
    userVariable("tabDirectoryPath", directory) +
      userVariable("tabDirectoryName", folder) +
      `\x1b]7;${url.href}\x07`,
  );
}

export default Plugin.define({
  id: "iterm-directory",
  setup(context) {
    if (
      process.env.TERM_PROGRAM !== "iTerm.app" ||
      process.env.TMUX ||
      !process.stdout.isTTY
    )
      return;

    const original = process.env.PWD || process.cwd();
    return context.ui.slot({
      append: "app",
      render() {
        let last = original;
        createEffect(() => {
          const directory = context.location?.directory;
          if (!directory || directory === last) return;
          reportDirectory(directory);
          last = directory;
        });
        onCleanup(() => {
          if (last !== original) reportDirectory(original);
        });
        return null;
      },
    });
  },
});
