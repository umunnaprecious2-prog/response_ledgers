import type { Meta, StoryObj } from "@storybook/react";
import { Card, CardHeader } from "./Card";

const meta: Meta<typeof Card> = {
  title: "UI/Card",
  component: Card,
};

export default meta;
type Story = StoryObj<typeof Card>;

export const Default: Story = {
  args: {
    children: (
      <>
        <CardHeader title="Card Title" />
        <p className="text-small text-text-secondary">Card content goes here.</p>
      </>
    ),
  },
};

export const WithAction: Story = {
  args: {
    children: (
      <>
        <CardHeader
          title="Metrics"
          action={<span className="text-caption text-muted">View all</span>}
        />
        <p className="text-small text-text-secondary">
          Dashboard metric card content.
        </p>
      </>
    ),
  },
};

export const NoPadding: Story = {
  args: {
    padding: false,
    children: (
      <div className="p-4">
        <p className="text-small text-text-secondary">Custom padded content.</p>
      </div>
    ),
  },
};
