import type { Meta, StoryObj } from "@storybook/react";
import { Badge, PriorityBadge, SlaBadge, StatusBadge } from "./Badge";

const meta: Meta<typeof Badge> = {
  title: "UI/Badge",
  component: Badge,
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const Critical: Story = {
  args: { variant: "critical", children: "Critical" },
};

export const High: Story = {
  args: { variant: "high", children: "High" },
};

export const Success: Story = {
  args: { variant: "success", children: "Success" },
};

export const Warning: Story = {
  args: { variant: "warning", children: "Warning" },
};

export const Info: Story = {
  args: { variant: "info", children: "Info" },
};

export const Neutral: Story = {
  args: { variant: "neutral", children: "Neutral" },
};

export const PriorityBadges: Story = {
  render: () => (
    <div className="flex gap-2">
      <PriorityBadge priority="critical" />
      <PriorityBadge priority="high" />
      <PriorityBadge priority="medium" />
      <PriorityBadge priority="low" />
    </div>
  ),
};

export const SlaBadges: Story = {
  render: () => (
    <div className="flex gap-2">
      <SlaBadge status="within" />
      <SlaBadge status="warning" />
      <SlaBadge status="breached" />
    </div>
  ),
};

export const StatusBadges: Story = {
  render: () => (
    <div className="flex gap-2">
      <StatusBadge status="open" />
      <StatusBadge status="pending" />
      <StatusBadge status="solved" />
      <StatusBadge status="approved" />
      <StatusBadge status="rejected" />
    </div>
  ),
};
