/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui";
import { MouseButton } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { highContextPercent } from "./context.mjs";

export default Plugin.define({
  id: "context-warning",
  setup(context) {
    const sessions = context.data.session;
    const percent = (sessionID: string) => {
      const session = sessions.get(sessionID);
      return highContextPercent(
        sessions.message.list(sessionID),
        context.data.location.model.list(session?.location),
        session?.revert?.messageID,
      );
    };
    const warning = (value: number) => (
      <text
        fg={context.theme.text.feedback.warning.base}
        wrapMode="none"
        flexShrink={0}
      >
        High context: {value}%
      </text>
    );
    const track = (id: string) => {
      if (id !== "global" && !sessions.get(id))
        void sessions.sync(id).catch(() => {});
    };
    const stops = [
      context.data.on("session.execution.started", ({ data }) =>
        track(data.sessionID),
      ),
      context.data.on("form.created", ({ data }) => track(data.form.sessionID)),
      context.data.on("permission.asked", ({ data }) => track(data.sessionID)),
    ];
    const [trail, setTrail] = createSignal<string[]>([]);
    const stopSidebar = context.ui.slot({
      prepend: "sidebar.content",
      render: (props) => {
        const path = createMemo(() => {
          const ids = trail();
          return ids.at(-1) === props.sessionID ? ids : [props.sessionID];
        });
        const previous = createMemo(() => {
          const ids = path();
          for (let i = ids.length - 2; i >= 0; i--) {
            const session = sessions.get(ids[i]);
            if (session && !session.time.archived) return session;
          }
        });
        const navigate = (sessionID: string) => {
          const ids = path();
          const index = ids.indexOf(sessionID);
          setTrail(index < 0 ? [...ids, sessionID] : ids.slice(0, index + 1));
          context.ui.router.navigate({ type: "session", sessionID });
        };
        const others = createMemo(() => {
          const current = sessions.root(props.sessionID);
          return sessions
            .list()
            .filter(({ id }) => id !== current && id !== props.sessionID);
        });
        createEffect(() => {
          for (const { id } of others()) {
            if (sessions.status(id) !== "running") continue;
            if (!sessions.form.list(id))
              void sessions.form.sync(id).catch(() => {});
            if (!sessions.permission.list(id))
              void sessions.permission.sync(id).catch(() => {});
          }
        });
        const headings = ["Back", "Waiting", "Running", "Subagents"] as const;
        const groups = createMemo(() => {
          const rows: Record<
            (typeof headings)[number],
            ReturnType<typeof others>
          > = {
            Back: [],
            Waiting: [],
            Running: [],
            Subagents: [],
          };
          const back = previous();
          const candidates = back
            ? [back, ...others().filter(({ id }) => id !== back.id)]
            : others();
          for (const session of candidates) {
            const { id, parentID } = session;
            if (
              sessions.form.list(id)?.length ||
              sessions.permission.list(id)?.length
            ) {
              rows.Waiting.push(session);
            } else if (sessions.status(id) === "running") {
              rows[parentID ? "Subagents" : "Running"].push(session);
            } else if (id === back?.id) {
              rows.Back.push(session);
            }
          }
          return rows;
        });
        const { text } = context.theme;
        return (
          <box flexShrink={0}>
            <Show when={percent(props.sessionID)}>
              {(value) => warning(value())}
            </Show>
            <For each={headings}>
              {(heading) => (
                <Show when={groups()[heading].length}>
                  <Show when={heading !== "Back"}>
                    <text
                      fg={
                        heading === "Waiting"
                          ? text.feedback.warning.base
                          : text.base
                      }
                    >
                      <strong>{heading}</strong>
                    </text>
                  </Show>
                  <For each={groups()[heading]}>
                    {(session) => {
                      const [hovered, setHovered] = createSignal(false);
                      return (
                        <text
                          fg={
                            hovered() ? text.feedback.warning.base : text.base
                          }
                          wrapMode="none"
                          truncate
                          onMouseOver={() => setHovered(true)}
                          onMouseOut={() => setHovered(false)}
                          onMouseUp={(event) => {
                            if (event.button === MouseButton.LEFT)
                              navigate(session.id);
                          }}
                        >
                          {session.id === previous()?.id ? "← Back: " : "› "}
                          {session.title || session.id}
                        </text>
                      );
                    }}
                  </For>
                </Show>
              )}
            </For>
          </box>
        );
      },
    });
    const stopFooter = context.ui.slot({
      append: "prompt.footer",
      render: (props) => {
        const dimensions = useTerminalDimensions();
        const usage = createMemo(() =>
          props.sessionID ? percent(props.sessionID) : undefined,
        );
        const live = createMemo(() => {
          if (!props.sessionID) return "";
          const subagents = sessions
            .family(props.sessionID)
            .filter(
              (id) =>
                id !== props.sessionID && sessions.status(id) === "running",
            ).length;
          const shells = context.data.shell
            .list(context.location)
            .filter(
              (shell) => shell.metadata.sessionID === props.sessionID,
            ).length;
          return [
            subagents
              ? `${subagents} subagent${subagents === 1 ? "" : "s"}`
              : "",
            shells ? `${shells} shell${shells === 1 ? "" : "s"}` : "",
          ]
            .filter(Boolean)
            .join(" · ");
        });
        const shortcut = (id: string) => context.keymap.shortcuts(id)[0];
        return (
          <Show
            when={props.mode === "normal"}
            fallback={
              <text fg={context.theme.text.muted}>esc exit shell mode</text>
            }
          >
            <Show when={live()}>
              <text
                fg={context.theme.text.muted}
                wrapMode="none"
                flexShrink={0}
                onMouseUp={() => context.keymap.dispatch("session.child.first")}
              >
                {shortcut("session.child.first")} {live()}
              </text>
            </Show>
            <Show when={usage()}>{(value) => warning(value())}</Show>
            <Show when={props.showDetails && dimensions().width >= 44}>
              <Show when={!usage() && !live()}>
                <text fg={context.theme.text.muted} flexShrink={0}>
                  {shortcut("agent.cycle")} agents
                </text>
              </Show>
              <text
                fg={context.theme.text.muted}
                wrapMode="none"
                flexShrink={0}
              >
                {shortcut("command.palette.show")} commands
              </text>
            </Show>
          </Show>
        );
      },
    });
    return () => {
      stops.forEach((stop) => stop());
      stopSidebar();
      stopFooter();
    };
  },
});
