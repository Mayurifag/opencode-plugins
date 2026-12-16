export default {
  id: "local.show-image",
  async setup(ctx) {
    await ctx.tool.transform((editor) => {
      editor.add({
        name: "show_image",
        options: { codemode: false },
        description:
          "Display one image above the user's terminal prompt until their next message. " +
          "Use only to present an image to the user, never for inspection or debugging. " +
          "First read the image with read in this turn, then call show_image with the same path.",
        input: {
          type: "object",
          properties: { path: { type: "string", minLength: 1 } },
          required: ["path"],
          additionalProperties: false,
        },
        async execute({ path }, { sessionID }) {
          const messages = await ctx.session.context({ sessionID });
          for (let i = messages.length - 1; i >= 0; i--) {
            const message = messages[i];
            if (message.type === "user") break;
            if (message.type !== "assistant") continue;
            const read = message.content.findLast(
              (part) =>
                part.type === "tool" &&
                part.name === "read" &&
                part.state.status === "completed" &&
                part.state.input.path === path &&
                part.state.content.some(
                  (item) =>
                    item.type === "file" && item.mime.startsWith("image/"),
                ),
            );
            if (read) {
              return {
                content: "Image selected for the terminal preview.",
                metadata: { imageReadID: read.id },
              };
            }
          }
          throw new Error(
            "Read this image in the current turn before showing it.",
          );
        },
      });
    });
  },
};
