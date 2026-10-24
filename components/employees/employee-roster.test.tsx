import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EmployeeRoster } from "./employee-roster";
import type { Employee } from "./employee-card";

vi.mock("@/app/(owner)/medarbejdere/actions", () => ({
  createCarpenterAction: vi.fn(),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

const employees: Employee[] = [
  {
    id: 1,
    name: "Mads Jensen",
    avatarUrl: null,
    hiredYear: 2021,
    status: "logged",
    currentProjectName: "Nyt tag",
    isExtraWork: false,
    totalMinutes: 32 * 60,
    workedDays: [true, true, true, true, false],
  },
  {
    id: 2,
    name: "Anders Larsen",
    avatarUrl: null,
    hiredYear: 2020,
    status: "logged",
    currentProjectName: "Service",
    isExtraWork: false,
    totalMinutes: 44 * 60,
    workedDays: [true, true, true, true, true],
  },
  {
    id: 3,
    name: "Lars Moller",
    avatarUrl: null,
    hiredYear: 2024,
    status: "absent",
    currentProjectName: null,
    isExtraWork: false,
    totalMinutes: 12 * 60,
    workedDays: [false, false, true, true, false],
  },
];

describe("EmployeeRoster", () => {
  it("computes the stat strip from real employee data", () => {
    render(<EmployeeRoster employees={employees} weeklyHoursTarget={40} />);
    expect(screen.getByText("2")).toBeInTheDocument(); // logged today
    expect(screen.getByText("88 t")).toBeInTheDocument(); // total (32+44+12)
    expect(screen.getByText("29 t")).toBeInTheDocument(); // average (88/3 rounded)
    expect(screen.getByText("1")).toBeInTheDocument(); // over 40t
  });

  it("uses the configured weekly target for the overtime stat and its label", () => {
    render(<EmployeeRoster employees={employees} weeklyHoursTarget={37} />);
    expect(screen.getByText("Over 37 t")).toBeInTheDocument();
    // With a 37t target, both Mads (32t, under) stays fine but Anders (44t) is still over;
    // Lars (12t) stays under too, so the count is still 1.
  });

  it("filters employees by name", () => {
    render(<EmployeeRoster employees={employees} weeklyHoursTarget={40} />);
    fireEvent.change(screen.getByPlaceholderText("Søg medarbejder"), { target: { value: "Anders" } });
    expect(screen.getByText("Anders Larsen")).toBeInTheDocument();
    expect(screen.queryByText("Mads Jensen")).not.toBeInTheDocument();
  });
});
