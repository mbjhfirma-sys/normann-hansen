import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EmployeeCard, type Employee } from "./employee-card";

function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: 1,
    name: "Mads Jensen",
    avatarUrl: null,
    hiredYear: 2021,
    status: "logged",
    currentProjectName: "Nyt tag",
    totalMinutes: 1920,
    workedDays: [true, true, true, true, false],
    ...overrides,
  };
}

describe("EmployeeCard", () => {
  it("shows the employee's name, hire year, status, and current project", () => {
    render(<EmployeeCard employee={makeEmployee()} weeklyHoursTarget={40} />);
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Tømrer · ansat 2021")).toBeInTheDocument();
    expect(screen.getByText("Registreret")).toBeInTheDocument();
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
  });

  it("shows 'Ikke tildelt i dag' when there is no current project", () => {
    render(<EmployeeCard employee={makeEmployee({ currentProjectName: null })} weeklyHoursTarget={40} />);
    expect(screen.getByText("Ikke tildelt i dag")).toBeInTheDocument();
  });

  it("flags a warning when weekly hours exceed the configured target", () => {
    render(<EmployeeCard employee={makeEmployee({ totalMinutes: 44 * 60 })} weeklyHoursTarget={40} />);
    expect(screen.getByText("44/40 t ⚠")).toBeInTheDocument();
  });

  it("does not flag a warning under the target", () => {
    render(<EmployeeCard employee={makeEmployee({ totalMinutes: 32 * 60 })} weeklyHoursTarget={40} />);
    expect(screen.getByText("32/40 t")).toBeInTheDocument();
  });

  it("uses a custom weekly target when the owner has configured one", () => {
    render(<EmployeeCard employee={makeEmployee({ totalMinutes: 35 * 60 })} weeklyHoursTarget={37} />);
    expect(screen.getByText("35/37 t")).toBeInTheDocument();
  });
});
