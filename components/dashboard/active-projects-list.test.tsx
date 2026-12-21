import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ActiveProjectsList } from "./active-projects-list";

describe("ActiveProjectsList progress bars", () => {
  it("sets the progress bar's width via a CSS custom property matching progressPct, including 0", () => {
    render(
      <ActiveProjectsList
        projects={[{ id: 1, name: "Service", address: "Industrivej 7", taskCount: 0, completedTaskCount: 0, progressPct: 0 }]}
      />
    );
    const bar = document.querySelector(".animate-nh-grow-pct") as HTMLElement;
    expect(bar.style.getPropertyValue("--nh-pct")).toBe("0%");
  });
});
