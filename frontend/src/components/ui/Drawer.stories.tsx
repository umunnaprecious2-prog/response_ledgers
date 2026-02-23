import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Drawer } from "./Drawer";
import { Button } from "./Button";

const meta: Meta<typeof Drawer> = {
  title: "UI/Drawer",
  component: Drawer,
};

export default meta;
type Story = StoryObj<typeof Drawer>;

function DrawerDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open Drawer</Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Scoring Details"
      >
        <div className="flex flex-col gap-3">
          <p className="text-small text-text-secondary">
            Rule breakdown and AI adjustment details appear here.
          </p>
          <div className="rounded-md border border-border p-3">
            <p className="text-caption text-muted">Final Score</p>
            <p className="text-h3 font-bold text-text-primary">0.8723</p>
          </div>
        </div>
      </Drawer>
    </>
  );
}

export const Default: Story = {
  render: () => <DrawerDemo />,
};
