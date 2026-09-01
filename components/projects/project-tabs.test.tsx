import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProjectTabs } from "./project-tabs";

vi.mock("next/navigation", () => ({
  usePathname: () => "/projekter/1/opgaver",
}));

describe("ProjectTabs", () => {
  it("marks the current tab as active", () => {
    render(<ProjectTabs projectId={1} />);
    expect(screen.getByText("Opgaver")).toHaveClass("text-primary");
    expect(screen.getByText("Overblik")).not.toHaveClass("text-primary");
  });
});
