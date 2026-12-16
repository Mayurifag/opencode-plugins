# OpenCode plugins

Keep plugin code here so it can be reviewed and tested without publishing personal dotfiles.
Package only `plugins/` and `tui-plugins/` at the root of the GitHub release archive. The installer pins the release.
Do not publish to npm.

## Server plugins

- `awake` keeps long-running sessions and terminal jobs from stopping when the computer would sleep.
- `compaction-title` updates stale session titles when the topic changes before compaction.
- `handy` uses conversation context to help Handy avoid repeated Russian dictation errors.
- `preserve-eof` prevents patches from adding unwanted final newlines and respects EditorConfig.
- `show-image` selects an image read this turn so inspection alone does not display it to the user.
- `sudo` runs approved commands with KeePassXC so passwords stay out of chat and interactive prompts.

## TUI plugins

- `codex-usage` shows remaining Codex quota and reset times to help plan work.
- `context-warning` warns at 80% context use so the user can act before compaction.
- `git-changes` shows lines added and removed in the sidebar to make unexpected changes easier to spot.
- `image-preview` shows the selected image above the prompt until the next message, without opening another app.
- `mcp-retry` reconnects failed MCP servers without disturbing working connections.
- `prompt-shortcuts` handles directory changes, handoffs and reviews locally instead of sending commands to the model.
- `yakuake-status` marks working, waiting and ready projects in tab titles so requests for input are easy to find.

## Maintenance

- Keep server entry points in `plugins/*.js`. OpenCode discovers them automatically.
- Keep each TUI entry point at `tui-plugins/<name>/tui.ts` or `tui.tsx`. CLI settings reference the directory by name.
- Keep tests and support modules in `.mjs` files so OpenCode does not load them as plugins.
- Preserve `plugins/awake.LICENSE`. Keep credentials, machine paths and personal settings out of the archive.
- The host supplies runtime dependencies. Match the `editorconfig` test version to the host manifest.
- Compaction titles or iTerm2 image previews -> `WORKAROUNDS-ADR.md`.
- Run `npm ci --ignore-scripts` and `npm run check` with Node 26. For loading changes, verify discovery, setup and
  hook execution separately in an isolated OpenCode configuration.
