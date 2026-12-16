import type { SessionMessageInfo } from "@opencode/client";
import { Plugin } from "@opencode/plugin/tui";
import { useTerminalDimensions } from "@opentui/solid";
import { createMemo, createSignal, Show } from "solid-js";

function selectedImage(messages: SessionMessageInfo[], revertID?: string) {
  const end = revertID
    ? messages.findIndex((message) => message.id === revertID)
    : messages.length;
  let readID: string | undefined;
  for (let i = end - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.type === "user") break;
    if (message.type !== "assistant") continue;
    for (let j = message.content.length - 1; j >= 0; j--) {
      const part = message.content[j];
      if (part.type !== "tool" || part.state.status !== "completed") continue;
      if (!readID && part.name === "show_image") {
        const id = part.state.metadata?.imageReadID;
        if (typeof id === "string") readID = id;
        continue;
      }
      if (part.name !== "read" || part.id !== readID) continue;
      const file = part.state.content.findLast(
        (item) =>
          item.type === "file" &&
          item.mime.startsWith("image/") &&
          ((item.uri.startsWith("data:image/") && !item.uri.endsWith(",")) ||
            /^media:[0-9a-f]{64}$/.test(item.uri)),
      );
      if (file?.type === "file") return file.uri;
    }
  }
}

export default Plugin.define({
  id: "local.image-preview",
  setup(context) {
    const sessions = context.data.session;
    return context.ui.slot({
      append: "session.composer.top",
      render: (props) => {
        const dimensions = useTerminalDimensions();
        const uri = createMemo(() => {
          const { sessionID } = props;
          if (
            sessions.status(sessionID) === "running" &&
            !sessions.form.list(sessionID)?.length
          )
            return;
          return selectedImage(
            sessions.message.list(sessionID),
            sessions.get(sessionID)?.revert?.messageID,
          );
        });
        return (
          <Show when={uri()} keyed>
            {(image) => {
              const caps = context.renderer.capabilities;
              const useSixel =
                caps?.terminal.name === "iTerm2" &&
                caps.sixel &&
                caps.multiplexer === "none" &&
                (!caps.image_protocol || caps.image_protocol === "auto");
              const [source, setSource] = createSignal<string | Uint8Array>();
              const [failed, setFailed] = createSignal(false);
              const fail = () => setFailed(true);
              if (image.startsWith("media:")) {
                void context.client.experimental.media
                  .get({ hash: image.slice(6) })
                  .then(setSource, fail);
              } else {
                setSource(image);
              }
              return (
                <Show
                  when={!failed()}
                  fallback={
                    <text fg={context.theme.text.muted}>
                      Could not load the image preview.
                    </text>
                  }
                >
                  <box
                    backgroundColor={
                      useSixel
                        ? context.theme.background.raised.base
                        : context.theme.background.base
                    }
                    paddingX={3}
                    paddingBottom={1}
                    height={Math.max(2, Math.floor(dimensions().height * 0.35))}
                    overflow="hidden"
                    flexShrink={0}
                  >
                    <image
                      source={source()}
                      fit="fit"
                      protocol={useSixel ? "sixel" : "auto"}
                      width="100%"
                      height="100%"
                      onError={fail}
                    />
                  </box>
                </Show>
              );
            }}
          </Show>
        );
      },
    });
  },
});
