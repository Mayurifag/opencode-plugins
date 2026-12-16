# Temporary workarounds

## OpenCode session titles after compaction

- `plugins/compaction-title.js` refreshes top-level titles after successful compaction.
  OpenCode 2.4.1 lacks [automatic title refresh](https://github.com/anomalyco/opencode/issues/69905).
  Its server plugin API [clears an empty title](https://github.com/anomalyco/opencode/issues/58547).
- Use the configured title model with recent user requests captured before compaction replaces the conversation.
  If a background summary replaces them first, use a short excerpt only with the same provider.
  Remove the plugin when a built-in setting follows the latest topic after both manual and automatic compaction.
  Verify with a topic change and check that failed compaction leaves the title intact.

## OpenCode image placement in iTerm2

- In OpenCode 2.4.1 on iTerm2 3.7.9, automatic graphics selection can draw the preview behind the transcript.
  `tui-plugins/image-preview/tui.tsx` prefers SIXEL in iTerm2 when available.
- [iTerm2 3.7.10 fixed background-tab scrolling](https://github.com/gnachman/iTerm2/commit/0caccf13648d7690cf54f2db50c52dd518784322).
  The full-screen resize workaround was removed. With the transcript background, closing a 1600 × 450 JPEG in a
  190 × 43 background tab still left 134 image cells along the bottom and right edges. The SIXEL preview uses the
  theme's raised background so OpenCode clears the entire preview area on close. Return to the base background when
  the same test leaves zero image cells, unchanged scrollback and an intact prompt and sidebar.
- Remove the override when automatic selection keeps a wide JPEG above the prompt on a Retina display.
  Check that new replies, scrolling and resizing leave the transcript clear and the next prompt removes the image.
