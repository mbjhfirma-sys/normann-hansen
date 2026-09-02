import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { NeedsAttention } from "./needs-attention";

describe("NeedsAttention", () => {
  it("renders nothing when there are no items", () => {
    const { container } = render(<NeedsAttention items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a missing-registration alert with its Danish message and a link to Timer", () => {
    render(
      <NeedsAttention
        items={[{ kind: "missing_registration", message: "Thomas mangler at registrere timer fra i går." }]}
      />
    );
    expect(screen.getByText("Thomas mangler at registrere timer fra i går.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gå til registreringer" })).toHaveAttribute("href", "/timer");
  });

  it("renders a project-starting alert with its Danish message and no action link", () => {
    render(<NeedsAttention items={[{ kind: "project_starting", message: "Projekt Industrivej 7 starter i morgen." }]} />);
    expect(screen.getByText("Projekt Industrivej 7 starter i morgen.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("renders the section heading", () => {
    render(<NeedsAttention items={[{ kind: "project_starting", message: "x" }]} />);
    expect(screen.getByText("KRÆVER OPMÆRKSOMHED")).toBeInTheDocument();
  });
});
