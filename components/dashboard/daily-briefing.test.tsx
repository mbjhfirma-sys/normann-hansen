import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DailyBriefing } from "./daily-briefing";

describe("DailyBriefing", () => {
  it("still renders the Danish attention sentence and the carpenter ratio", () => {
    render(
      <DailyBriefing dayLabel="Mandag d. 21. december" loggedCount={4} totalCarpenters={6} activeProjectsCount={3} notificationCount={2} />
    );
    expect(screen.getByText(/2 sager kræver din opmærksomhed/)).toBeInTheDocument();
    expect(screen.getByText("/6")).toBeInTheDocument();
  });
});
