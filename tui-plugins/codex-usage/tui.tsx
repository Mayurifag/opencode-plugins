/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui";
import { createSignal, For, onCleanup } from "solid-js";
import { createUsagePoller } from "./codex.mjs";

export default Plugin.define({
  id: "codex-usage",
  setup(context) {
    const [usage, setUsage] = createSignal(["Loading..."]);
    const poller = createUsagePoller(context.renderer, setUsage);
    const view = () => {
      onCleanup(poller.mount());
      return (
        <box flexDirection="column" width="100%" maxWidth={75} flexShrink={0}>
          <For each={usage()}>
            {(row) => <text fg={context.theme.text.muted}>{row}</text>}
          </For>
        </box>
      );
    };
    const stopSidebar = context.ui.slot({
      append: "sidebar.content",
      render: view,
    });
    const stopHome = context.ui.slot({ before: "home.footer", render: view });

    return () => {
      poller.dispose();
      stopHome();
      stopSidebar();
    };
  },
});
