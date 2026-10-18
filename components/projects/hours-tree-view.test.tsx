import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { HoursTreeView } from "./hours-tree-view";
import type { HoursTreeNode } from "@/lib/data/projects";

const getProjectHoursTreeAction = vi.fn();
const getProjectHoursDetailAction = vi.fn();
vi.mock("@/app/(owner)/projekter/[id]/timer/actions", () => ({
  getProjectHoursTreeAction: (...args: unknown[]) => getProjectHoursTreeAction(...args),
  getProjectHoursDetailAction: (...args: unknown[]) => getProjectHoursDetailAction(...args),
}));

afterEach(() => {
  vi.clearAllMocks();
});

function split(productionMinutes: number, extraMinutes: number) {
  return { productionMinutes, extraMinutes, totalMinutes: productionMinutes + extraMinutes };
}

const blok: HoursTreeNode = {
  id: 20,
  name: "Blok A",
  address: "Testvej 1",
  status: "active",
  depth: 1,
  targetMinutes: 12000,
  own: split(6000, 0),
  rollup: split(6000, 0),
  children: [],
};

const tree: HoursTreeNode = {
  id: 10,
  name: "Søndervænget",
  address: "Testvej 1",
  status: "active",
  depth: 0,
  targetMinutes: null,
  own: split(0, 0),
  rollup: split(6000, 0),
  children: [blok],
};

const carpenters = [{ id: 1, name: "Mads Jensen" }];
const extraWorkCases = [{ id: 5, title: "Flyt døråbning" }];

describe("HoursTreeView", () => {
  it("renders the root node's name as plain text, not a link", () => {
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);
    expect(screen.getByText("Søndervænget")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Søndervænget" })).not.toBeInTheDocument();
  });

  it("renders a child node's name as a link to its own Timer tab", () => {
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);
    const link = screen.getByRole("link", { name: "Blok A" });
    expect(link).toHaveAttribute("href", "/projekter/20/timer");
  });

  it("links to the cross-project comparison page", () => {
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);
    expect(screen.getByRole("link", { name: "Sammenlign med andre projekter" })).toHaveAttribute("href", "/projekter/sammenlign");
  });

  it("shows the balance badge only for a node with a target set", () => {
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);
    // Root has no target - no badge. Blok A has a 12000-minute target vs 6000 used -> "+100,0t".
    expect(screen.getByText("+100,0t")).toBeInTheDocument();
  });

  it("fetches and shows detail entries only after Detaljer is clicked", async () => {
    getProjectHoursDetailAction.mockResolvedValue({
      entries: [
        {
          id: 1,
          userId: 1,
          userName: "Mads Jensen",
          date: "2026-09-08",
          startTime: "07:00",
          endTime: "11:00",
          minutes: 240,
          workType: "production",
          extraWorkCaseId: null,
          extraWorkCaseTitle: null,
          approvalStatus: "approved",
        },
      ],
    });
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);
    expect(getProjectHoursDetailAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByText("Detaljer")[0]);
    expect(getProjectHoursDetailAction).toHaveBeenCalledWith(10, {});
    expect(await screen.findByText("Mads Jensen")).toBeInTheDocument();
  });

  it("refetches the tree when a filter changes", async () => {
    getProjectHoursTreeAction.mockResolvedValue({ tree: { ...tree, own: split(999, 0), rollup: split(999, 0) } });
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);

    fireEvent.change(screen.getByDisplayValue("Alle medarbejdere"), { target: { value: "1" } });

    await waitFor(() => expect(getProjectHoursTreeAction).toHaveBeenCalledWith(10, { employeeId: 1 }));
  });

  it("expands to show child nodes by default, and can collapse them", () => {
    render(<HoursTreeView projectId={10} initialTree={tree} carpenters={carpenters} extraWorkCases={extraWorkCases} />);
    expect(screen.getByText("Blok A")).toBeInTheDocument();

    fireEvent.click(screen.getByText("expand_more"));
    expect(screen.queryByText("Blok A")).not.toBeInTheDocument();
  });
});
