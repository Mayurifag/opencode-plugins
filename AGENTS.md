# OpenCode plugins

Keep plugin code here so it can be reviewed and tested without publishing personal dotfiles.
Package only `plugins/` and `tui-plugins/` at the root of the GitHub release archive. The installer pins the release.
Do not publish to npm.

- Keep server entry points in `plugins/*.js`. OpenCode discovers them automatically.
- Keep each TUI entry point at `tui-plugins/<name>/tui.ts` or `tui.tsx`. CLI settings reference the directory by name.
- Keep tests and support modules in `.mjs` files so OpenCode does not load them as plugins.
- Preserve `plugins/awake.LICENSE`. Keep credentials, machine paths and personal settings out of the archive.
- The host supplies runtime dependencies. Match the `editorconfig` test version to the host manifest.
- Compaction titles or iTerm2 image previews -> `WORKAROUNDS-ADR.md`.
- Run `npm ci --ignore-scripts` and `npm run check` with Node 26. For loading changes, verify discovery, setup and
  hook execution separately in an isolated OpenCode configuration.
