import type { Preview } from "@storybook/react";
import "../src/styles/globals.css";

const preview: Preview = {
  parameters: {
    layout: "centered",
    backgrounds: {
      default: "light",
      values: [
        { name: "light", value: "#F9FAFB" },
        { name: "surface", value: "#FFFFFF" },
        { name: "dark", value: "#111827" },
      ],
    },
  },
};

export default preview;
