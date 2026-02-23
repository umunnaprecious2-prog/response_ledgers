import type { Meta, StoryObj } from "@storybook/react";
import { Tabs } from "./Tabs";

const meta: Meta<typeof Tabs> = {
  title: "UI/Tabs",
  component: Tabs,
};

export default meta;
type Story = StoryObj<typeof Tabs>;

export const Default: Story = {
  args: {
    tabs: [
      {
        id: "latest",
        label: "Latest Scoring",
        content: (
          <p className="text-small text-text-secondary">
            Latest scoring breakdown content.
          </p>
        ),
      },
      {
        id: "history",
        label: "Scoring History",
        content: (
          <p className="text-small text-text-secondary">
            Historical scoring events list.
          </p>
        ),
      },
      {
        id: "overrides",
        label: "Overrides",
        content: (
          <p className="text-small text-text-secondary">
            Override history for this ticket.
          </p>
        ),
      },
    ],
  },
};
