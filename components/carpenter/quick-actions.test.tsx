import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuickActions } from "./quick-actions";

describe("QuickActions", () => {
  it("renders the two Danish quick-action labels", () => {
    render(<QuickActions />);
    expect(screen.getByText("TAG BILLEDE")).toBeInTheDocument();
    expect(screen.getByText("SKRIV NOTE")).toBeInTheDocument();
  });
});
