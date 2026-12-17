/** @jsxImportSource @opentui/solid */
import { execFile } from "node:child_process";
import { statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, resolve } from "node:path";
import { promisify } from "node:util";
import { Plugin } from "@opencode/plugin/tui";
import { TextareaRenderable } from "@opentui/core";
import { Show } from "solid-js";

const run = promisify(execFile);

export default Plugin.define({
  id: "local.prompt-shortcuts",
  setup(context) {
    const [results, updateResults] = context.storage.memory<
      Record<string, string>
    >("results", { initial: {} });

    const runInTerminal = async (directory: string, command: string[]) => {
      await context.renderer.suspend();
      try {
        const code = await Bun.spawn(command, {
          cwd: directory,
          stdio: ["inherit", "inherit", "inherit"],
        }).exited;
        if (code !== 0) throw new Error(`exit code ${code}`);
      } finally {
        await context.renderer.resume();
      }
    };

    const openEditor = async (directory: string) => {
      const editor = process.env.VISUAL?.trim() || process.env.EDITOR?.trim();
      if (!editor) throw new Error("Set VISUAL or EDITOR to open a directory.");
      const command = Bun.which(editor)
        ? [editor]
        : Array.from(
            editor.matchAll(/"([^"]*)"|'([^']*)'|\S+/g),
            ([word, doubleQuoted, singleQuoted]) =>
              doubleQuoted ?? singleQuoted ?? word,
          );
      if (command.at(-1) !== ".") command.push(".");
      await runInTerminal(directory, command);
    };

    const launchHandoff = async (directory: string) => {
      await runInTerminal(
        directory,
        process.platform === "win32"
          ? ["pwsh.exe", "-NoLogo", "-Command", "q"]
          : ["zsh", "-ic", "q"],
      );

      try {
        const git = Bun.spawn(
          ["git", "--no-pager", "log", "-1", "--format=%s"],
          {
            cwd: directory,
            stderr: "ignore",
          },
        );
        const [output, code] = await Promise.all([
          new Response(git.stdout).text(),
          git.exited,
        ]);
        const subject = output.replace(/\p{Cc}/gu, " ").trim();
        if (code === 0 && subject)
          return `q finished · latest commit: ${subject}`;
      } catch {}
      return "q finished";
    };

    const handoff = async (directory: string, sessionID?: string) => {
      const key = sessionID ? `${sessionID}:${directory}` : directory;
      updateResults((draft) => {
        delete draft[key];
      });
      const message = await launchHandoff(directory);
      updateResults((draft) => {
        draft[key] = message;
      });
    };

    const changeDirectory = async (directory: string, target: string) => {
      if (
        target &&
        (isAbsolute(target) ||
          /^(?:~|\.\.?)(?:[\\/]|$)/.test(target) ||
          statSync(resolve(directory, target), {
            throwIfNoEntry: false,
          })?.isDirectory())
      ) {
        context.keymap.dispatch("session.cd", target);
        return;
      }

      const zoxide = Bun.which("zoxide", {
        PATH: resolve(homedir(), ".local/share/mise/installs/zoxide/global"),
      });
      const { stdout } = await run(zoxide ?? "zoxide", [
        "query",
        "--list",
        "--exclude",
        directory,
        "--",
        ...(target ? target.split(/\s+/) : []),
      ]);
      const matches = stdout.split(/\r?\n/).filter(Boolean);
      if (!matches.length) {
        context.ui.toast.show({
          message: target
            ? `No directory matches "${target}"`
            : "No directories in zoxide",
          variant: "warning",
        });
        return;
      }
      const destination = target
        ? matches[0]
        : await context.ui.dialog.select({
            title: "Change directory · zoxide",
            options: matches.map((value) => ({
              title: context.ui.format.path(value),
              value,
            })),
          });
      if (destination) context.keymap.dispatch("session.cd", destination);
    };

    const openReview = async (sessionID?: string) => {
      if (!sessionID) {
        const session = await context.client.session.create({
          location: context.location ?? context.data.location.default(),
        });
        sessionID = session.id;
        if (context.ui.router.current().type === "home") {
          context.ui.router.navigate({ type: "session", sessionID });
        }
      }
      await context.client.session.command({
        sessionID,
        name: "plannotator-review",
        text: "--no-git-remote-check",
        delivery: "queue",
      });
    };

    const notice = (message: string) => (
      <text fg={context.theme.text.base} wrapMode="none" truncate>
        ↳ {message}
      </text>
    );
    const stopNotice = context.ui.slot({
      append: "session.composer.top",
      render: (props) => (
        <Show
          when={
            results[
              `${props.sessionID}:${context.data.session.get(props.sessionID)?.location.directory}`
            ]
          }
        >
          {(message) => notice(message())}
        </Show>
      ),
    });
    const stopPrompt = context.ui.slot({
      append: "prompt.footer",
      render: (props) => {
        context.keymap.layer(() => ({
          priority: 100,
          enabled: props.mode === "normal",
          commands: [
            {
              bind: "return",
              run: () => {
                const prompt = context.renderer.currentFocusedRenderable;
                if (
                  !(prompt instanceof TextareaRenderable) ||
                  !("getClipboardText" in prompt) ||
                  typeof prompt.getClipboardText !== "function"
                )
                  return false;

                const shortcut = prompt.plainText;
                if (shortcut === "czcd") {
                  prompt.setText("");
                  void run("chezmoi", ["source-path"])
                    .then(({ stdout }) =>
                      context.keymap.dispatch("session.cd", stdout.trim()),
                    )
                    .catch((error) =>
                      context.ui.toast.show({
                        message: `Could not run czcd: ${error}`,
                        variant: "error",
                      }),
                    );
                  return;
                }

                const { sessionID } = props;
                if (shortcut === "r") {
                  prompt.setText("");
                  void openReview(sessionID).catch((error) =>
                    context.ui.toast.show({
                      title: "Could not open Plannotator",
                      message: String(error),
                      variant: "error",
                    }),
                  );
                  return;
                }

                const cd = /^cd(?:[ \t]+(.*))?$/.exec(shortcut);
                if (!cd && shortcut !== "q" && shortcut !== "f") return false;

                const directory = sessionID
                  ? context.data.session.get(sessionID)?.location.directory
                  : (context.location ?? context.data.location.default())
                      .directory;
                if (!directory) {
                  context.ui.toast.show({
                    message: "Could not determine the current directory",
                    variant: "error",
                  });
                  return;
                }
                prompt.setText("");
                const action = cd
                  ? changeDirectory(
                      directory,
                      (cd[1] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2"),
                    )
                  : shortcut === "f"
                    ? openEditor(directory)
                    : handoff(directory, sessionID);
                void action.catch((error) =>
                  context.ui.toast.show({
                    message: `Could not run ${cd ? "cd" : shortcut}: ${error}`,
                    variant: "error",
                  }),
                );
              },
            },
          ],
        }));
        return (
          <Show
            when={
              !props.sessionID &&
              context.location &&
              results[context.location.directory]
            }
          >
            {(message) => notice(message())}
          </Show>
        );
      },
    });
    return () => {
      stopNotice();
      stopPrompt();
    };
  },
});
