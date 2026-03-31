import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolCallBadge } from "../ToolCallBadge";
import type { ToolInvocation } from "ai";

afterEach(() => {
  cleanup();
});

function makeInvocation(
  toolName: string,
  args: Record<string, unknown>,
  state: "partial-call" | "call" | "result" = "call"
): ToolInvocation {
  if (state === "result") {
    return { toolCallId: "1", toolName, args, state, result: "ok" } as ToolInvocation;
  }
  return { toolCallId: "1", toolName, args, state } as ToolInvocation;
}

// str_replace_editor labels
test("shows 'Creating' label for str_replace_editor create command", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "/src/Card.jsx" })} />);
  expect(screen.getByText("Creating Card.jsx")).toBeDefined();
});

test("shows 'Editing' label for str_replace_editor str_replace command", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "str_replace", path: "/src/App.tsx" })} />);
  expect(screen.getByText("Editing App.tsx")).toBeDefined();
});

test("shows 'Editing' label for str_replace_editor insert command", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "insert", path: "/src/index.ts" })} />);
  expect(screen.getByText("Editing index.ts")).toBeDefined();
});

test("shows 'Reading' label for str_replace_editor view command", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "view", path: "/src/utils.ts" })} />);
  expect(screen.getByText("Reading utils.ts")).toBeDefined();
});

// file_manager labels
test("shows 'Renaming' label for file_manager rename command", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("file_manager", { command: "rename", path: "/src/Old.tsx" })} />);
  expect(screen.getByText("Renaming Old.tsx")).toBeDefined();
});

test("shows 'Deleting' label for file_manager delete command", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("file_manager", { command: "delete", path: "/src/Temp.tsx" })} />);
  expect(screen.getByText("Deleting Temp.tsx")).toBeDefined();
});

// State indicators
test("shows spinner when state is 'call'", () => {
  const { container } = render(
    <ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "/src/Card.jsx" }, "call")} />
  );
  expect(container.querySelector(".animate-spin")).toBeTruthy();
});

test("shows spinner when state is 'partial-call'", () => {
  const { container } = render(
    <ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "/src/Card.jsx" }, "partial-call")} />
  );
  expect(container.querySelector(".animate-spin")).toBeTruthy();
});

test("shows green dot when state is 'result'", () => {
  const { container } = render(
    <ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "/src/Card.jsx" }, "result")} />
  );
  expect(container.querySelector(".bg-emerald-500")).toBeTruthy();
  expect(container.querySelector(".animate-spin")).toBeFalsy();
});

// Filename extraction
test("extracts filename from nested path", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation("str_replace_editor", { command: "create", path: "/src/components/ui/Button.tsx" })} />);
  expect(screen.getByText("Creating Button.tsx")).toBeDefined();
});
