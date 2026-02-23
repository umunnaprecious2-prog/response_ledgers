import type { Meta, StoryObj } from "@storybook/react";
import { Input, Textarea } from "./Input";

const meta: Meta<typeof Input> = {
  title: "UI/Input",
  component: Input,
};

export default meta;
type Story = StoryObj<typeof Input>;

export const Default: Story = {
  args: {
    label: "Email",
    placeholder: "you@company.com",
  },
};

export const WithError: Story = {
  args: {
    label: "Email",
    placeholder: "you@company.com",
    error: "Email is required",
  },
};

export const Disabled: Story = {
  args: {
    label: "Read Only",
    value: "admin@company.com",
    disabled: true,
  },
};

export const TextareaDefault: Story = {
  render: () => (
    <Textarea
      label="Justification"
      placeholder="Explain why this override is needed..."
    />
  ),
};

export const TextareaWithError: Story = {
  render: () => (
    <Textarea
      label="Justification"
      placeholder="Enter reason..."
      error="Justification must be at least 10 characters"
    />
  ),
};
