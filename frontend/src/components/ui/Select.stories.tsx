import type { Meta, StoryObj } from "@storybook/react";
import { Select } from "./Select";

const meta: Meta<typeof Select> = {
  title: "UI/Select",
  component: Select,
};

export default meta;
type Story = StoryObj<typeof Select>;

export const Default: Story = {
  args: {
    label: "Priority",
    options: [
      { label: "Critical", value: "critical" },
      { label: "High", value: "high" },
      { label: "Medium", value: "medium" },
      { label: "Low", value: "low" },
    ],
  },
};

export const WithPlaceholder: Story = {
  args: {
    label: "Status Filter",
    placeholder: "Select status...",
    options: [
      { label: "Pending", value: "pending" },
      { label: "Approved", value: "approved" },
      { label: "Rejected", value: "rejected" },
    ],
  },
};

export const WithError: Story = {
  args: {
    label: "Priority",
    error: "Please select a priority",
    options: [
      { label: "Critical", value: "critical" },
      { label: "High", value: "high" },
    ],
  },
};
