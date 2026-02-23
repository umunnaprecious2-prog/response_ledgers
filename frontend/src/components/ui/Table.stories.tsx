import type { Meta, StoryObj } from "@storybook/react";
import { Table, TableHead, TableBody, TableRow, Th, Td } from "./Table";

const meta: Meta<typeof Table> = {
  title: "UI/Table",
  component: Table,
};

export default meta;
type Story = StoryObj<typeof Table>;

export const Default: Story = {
  render: () => (
    <Table>
      <TableHead>
        <tr>
          <Th>ID</Th>
          <Th>Name</Th>
          <Th>Status</Th>
          <Th>Score</Th>
        </tr>
      </TableHead>
      <TableBody>
        <TableRow>
          <Td>TK-001</Td>
          <Td>Login issue</Td>
          <Td>Open</Td>
          <Td>0.85</Td>
        </TableRow>
        <TableRow>
          <Td>TK-002</Td>
          <Td>Refund request</Td>
          <Td>Pending</Td>
          <Td>0.62</Td>
        </TableRow>
        <TableRow>
          <Td>TK-003</Td>
          <Td>Account locked</Td>
          <Td>Solved</Td>
          <Td>0.91</Td>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

export const Clickable: Story = {
  render: () => (
    <Table>
      <TableHead>
        <tr>
          <Th>Ticket</Th>
          <Th>Priority</Th>
        </tr>
      </TableHead>
      <TableBody>
        <TableRow onClick={() => alert("Clicked row 1")}>
          <Td>TK-001</Td>
          <Td>Critical</Td>
        </TableRow>
        <TableRow onClick={() => alert("Clicked row 2")}>
          <Td>TK-002</Td>
          <Td>High</Td>
        </TableRow>
      </TableBody>
    </Table>
  ),
};
