import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MaterialDeliveries } from "./material-deliveries";

describe("MaterialDeliveries", () => {
  it("shows an empty state when nothing is approved yet", () => {
    render(<MaterialDeliveries requests={[]} />);
    expect(screen.getByText("Ingen godkendte anmodninger afventer levering.")).toBeInTheDocument();
  });

  it("renders each approved request with its project and decision time", () => {
    render(
      <MaterialDeliveries
        requests={[
          {
            id: 1,
            item: "45x195 mm reglar",
            quantity: "20 stk",
            projectId: 7,
            projectName: "Ny terrasse",
            decidedAt: new Date("2026-09-04T10:00:00Z"),
          },
        ]}
      />
    );
    expect(screen.getByText("45x195 mm reglar · 20 stk")).toBeInTheDocument();
    expect(screen.getByText("Ny terrasse")).toBeInTheDocument();
  });
});
