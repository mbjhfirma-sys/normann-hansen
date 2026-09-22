import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuickActions } from "./quick-actions";

describe("QuickActions", () => {
  it("links each action to the active project's matching tab", () => {
    render(<QuickActions projectId={7} />);
    expect(screen.getByText("BILLEDE").closest("a")).toHaveAttribute("href", "/mine-projekter/7/kvalitetssikring");
    expect(screen.getByText("NOTE").closest("a")).toHaveAttribute("href", "/mine-projekter/7/noter");
    expect(screen.getByText("MATERIALE").closest("a")).toHaveAttribute("href", "/mine-projekter/7/materialer");
  });
});
