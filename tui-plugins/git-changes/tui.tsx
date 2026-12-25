import { Plugin } from "@opencode/plugin/tui";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";

export default Plugin.define({
  id: "git-changes",
  setup(context) {
    const [focused, setFocused] = createSignal(true);
    const focus = () => setFocused(true);
    const blur = () => setFocused(false);
    context.renderer.on("focus", focus);
    context.renderer.on("blur", blur);
    const stop = context.ui.slot({
      prepend: "sidebar.content",
      render: (props) => {
        const [changes, setChanges] = createSignal<{
          added: number;
          removed: number;
        }>();

        createEffect(() => {
          const location = context.data.session.get(props.sessionID)?.location;
          setChanges(undefined);
          if (
            !location ||
            context.data.location.vcs.info(location)?.provider !== "git"
          )
            return;

          createEffect(() => {
            if (!focused()) return;
            const controller = new AbortController();
            const { signal } = controller;
            let timer: ReturnType<typeof setTimeout>;
            const refresh = async () => {
              try {
                const { data } = await context.client.vcs.status(
                  { location },
                  { signal },
                );
                if (signal.aborted) return;
                let added = 0;
                let removed = 0;
                for (const file of data) {
                  added += file.additions;
                  removed += file.deletions;
                }
                setChanges(added || removed ? { added, removed } : undefined);
              } catch {
                if (!signal.aborted) setChanges(undefined);
              }
              if (!signal.aborted) timer = setTimeout(refresh, 10000);
            };
            void refresh();
            onCleanup(() => {
              controller.abort();
              clearTimeout(timer);
            });
          });
        });

        return (
          <Show when={changes()}>
            {(counts) => (
              <box flexDirection="row" gap={1} flexShrink={0}>
                <text fg={context.theme.text.base}>Git:</text>
                <text fg={context.theme.text.feedback.success.base}>
                  +{counts().added}
                </text>
                <text fg={context.theme.diff.text.removed}>
                  -{counts().removed}
                </text>
              </box>
            )}
          </Show>
        );
      },
    });
    return () => {
      context.renderer.off("focus", focus);
      context.renderer.off("blur", blur);
      stop();
    };
  },
});
