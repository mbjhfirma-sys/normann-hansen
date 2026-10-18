import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SearchModal } from "./search-modal";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

afterEach(() => {
  push.mockClear();
});

const projects = [
  { id: 1, name: "Nyt tag", address: "Strandvej 42" },
  { id: 2, name: "Ny terrasse", address: "Køgevej 18" },
];
const carpenters = [
  { id: 10, name: "Mads Jensen" },
  { id: 11, name: "Peter Hansen" },
];

describe("SearchModal", () => {
  it("is closed until the trigger is clicked", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    expect(screen.queryByPlaceholderText("Søg projekter eller medarbejdere...")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Søg"));
    expect(screen.getByPlaceholderText("Søg projekter eller medarbejdere...")).toBeInTheDocument();
  });

  it("opens on Ctrl+K from anywhere on the page", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByPlaceholderText("Søg projekter eller medarbejdere...")).toBeInTheDocument();
  });

  it("closes on Escape", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByPlaceholderText("Søg projekter eller medarbejdere...")).not.toBeInTheDocument();
  });

  it("shows every project and carpenter with an empty query, grouped by section", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("Ny terrasse")).toBeInTheDocument();
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("filters results as the query changes, matching project address too", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    fireEvent.change(screen.getByPlaceholderText("Søg projekter eller medarbejdere..."), { target: { value: "Køgevej" } });
    expect(screen.getByText("Ny terrasse")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
    expect(screen.queryByText("Mads Jensen")).not.toBeInTheDocument();
  });

  it("shows an empty state when nothing matches", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    fireEvent.change(screen.getByPlaceholderText("Søg projekter eller medarbejdere..."), { target: { value: "zzz-no-match" } });
    expect(screen.getByText("Ingen resultater")).toBeInTheDocument();
  });

  it("navigates to a clicked project and closes", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    fireEvent.click(screen.getByText("Nyt tag"));
    expect(push).toHaveBeenCalledWith("/projekter/1");
    expect(screen.queryByPlaceholderText("Søg projekter eller medarbejdere...")).not.toBeInTheDocument();
  });

  it("navigates to a clicked carpenter", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    fireEvent.click(screen.getByText("Peter Hansen"));
    expect(push).toHaveBeenCalledWith("/medarbejdere/11");
  });

  it("navigates to the selected result on Enter after arrow-down navigation", () => {
    render(<SearchModal projects={projects} carpenters={carpenters} />);
    fireEvent.click(screen.getByText("Søg"));
    const input = screen.getByPlaceholderText("Søg projekter eller medarbejdere...");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/projekter/2");
  });
});
