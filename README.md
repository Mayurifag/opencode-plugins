# OpenCode plugins

A collection of server and terminal UI (TUI) plugins for OpenCode 2. Install only the ones you want.

## Try an image preview

From the repository root or an unpacked [release](https://github.com/Mayurifag/opencode-plugins/releases), run:

~~~sh
config="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
mkdir -p "$config/plugins" "$config/tui-plugins"
cp plugins/show-image.js "$config/plugins/"
cp -R tui-plugins/image-preview "$config/tui-plugins/"
~~~

OpenCode loads server files in `plugins/` automatically. For each TUI plugin, copy its whole directory
and add its path to `plugins` in `$config/cli.json`. If the file already exists, merge the entry into it.

~~~json
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "plugins": ["./tui-plugins/image-preview"]
}
~~~

In a terminal that supports images, ask OpenCode: “Read `screenshot.png` and show it to me.”
Use a file in your project. The preview appears above the prompt until your next message.

## Server plugins

- `awake` keeps a Mac awake while sessions or terminal jobs run. With `pmset` permission, it can also prevent
  sleep when you close the lid.
- `compaction-title` refreshes the session title after compaction if the topic changed. The title and compaction
  models must use the same provider.
- `preserve-eof` keeps patches from adding unwanted final newlines and respects `.editorconfig`.
  Install its dependency with `npm install --prefix "$config" editorconfig@3.0.2`.
- `show-image` adds the `show_image` tool. It selects an image the agent read in the current turn for `image-preview`.
- `sudo` runs a command as root under OpenCode’s shell permissions. Give the command without `sudo`.
  It needs `jq`, `kpxc-cli`, one shared KeePassXC entry for `https://sudo.invalid/`, and GNU `timeout`
  on Linux or Homebrew `gtimeout` on macOS.

## Terminal plugins

- `codex-usage` shows remaining quota and reset times on the home screen and in the sidebar. Sign in with `codex login`.
- `context-warning` warns at 80% context use. Click a running or waiting session in the sidebar to switch to it.
- `git-changes` shows lines added and removed in the sidebar for the current Git repository.
- `image-preview` displays the image selected by `show-image`. Reading an image alone keeps it out of the preview.
- `mcp-retry` adds **Retry failed MCPs** to the sidebar and command palette when a server fails.
- `prompt-shortcuts` handles these inputs when you press Enter at the prompt:
  - `cd path` changes directories. Use `cd` to pick from zoxide or `cd keyword` to search it.
  - `czcd` opens the chezmoi source directory.
  - `f` opens the current directory with `$VISUAL` (for example, `code .`). If `VISUAL` is unset, it uses `$EDITOR`.
  - `q` runs your shell’s `q` command. `r` starts a review with `plannotator-review`.
- `yakuake-status` marks the project in the terminal tab title: 🟢 working, 🟠 waiting for input, 🔵 ready.
