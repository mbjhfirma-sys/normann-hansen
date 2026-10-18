import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { MaterialRequestsTable, type MaterialRequestRow } from "./material-requests-table";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const decideMaterialRequestAction = vi.fn().mockResolvedValue(undefined);
const markFulfilledAction = vi.fn().mockResolvedValue(undefined);
const updateMaterialRequestAction = vi.fn().mockResolvedValue(undefined);
const deleteMaterialRequestAction = vi.fn().mockResolvedValue(undefined);
vi.mock("@/app/(owner)/materialer/actions", () => ({
  decideMaterialRequestAction: (...args: unknown[]) => decideMaterialRequestAction(...args),
  markFulfilledAction: (...args: unknown[]) => markFulfilledAction(...args),
  updateMaterialRequestAction: (...args: unknown[]) => updateMaterialRequestAction(...args),
  deleteMaterialRequestAction: (...args: unknown[]) => deleteMaterialRequestAction(...args),
}));

const request: MaterialRequestRow = {
  id: 1,
  item: "45x195 mm reglar",
  quantity: "20 stk",
  urgency: "normal",
  note: null,
  status: "pending",
  createdAt: new Date("2026-09-01T10:00:00Z"),
  decidedAt: null,
  projectId: 7,
  projectName: "Villa Skovvej",
  requestedByName: "Anders Jensen",
};

function renderTable(requests: MaterialRequestRow[] = [request]) {
  return render(
    <ToastProvider>
      <MaterialRequestsTable requests={requests} />
    </ToastProvider>
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("MaterialRequestsTable project link", () => {
  it("links to the owner project route by default", () => {
    renderTable();
    expect(screen.getByText("Villa Skovvej")).toHaveAttribute("href", "/projekter/7/materialer");
  });

  it("links to the carpenter project route when projectLinkBase is overridden", () => {
    render(
      <ToastProvider>
        <MaterialRequestsTable requests={[request]} readOnly projectLinkBase="/mine-projekter" />
      </ToastProvider>
    );
    expect(screen.getByText("Villa Skovvej")).toHaveAttribute("href", "/mine-projekter/7/materialer");
  });
});

describe("MaterialRequestsTable owner edit/delete", () => {
  it("does not show the actions menu in read-only (carpenter) mode", () => {
    render(
      <ToastProvider>
        <MaterialRequestsTable requests={[request]} readOnly />
      </ToastProvider>
    );
    expect(screen.queryByLabelText("Flere handlinger")).not.toBeInTheDocument();
  });

  it("opens an edit dialog pre-filled with the request's fields and saves changes", async () => {
    renderTable();

    fireEvent.click(screen.getByLabelText("Flere handlinger"));
    fireEvent.click(screen.getByText("Rediger"));

    const itemInput = screen.getByPlaceholderText("Vare") as HTMLInputElement;
    const quantityInput = screen.getByPlaceholderText("Mængde") as HTMLInputElement;
    expect(itemInput.value).toBe("45x195 mm reglar");
    expect(quantityInput.value).toBe("20 stk");

    fireEvent.change(itemInput, { target: { value: "45x195 mm reglar, behandlet" } });
    fireEvent.click(screen.getByText("Gem"));

    await waitFor(() =>
      expect(updateMaterialRequestAction).toHaveBeenCalledWith(1, {
        item: "45x195 mm reglar, behandlet",
        quantity: "20 stk",
        urgency: "normal",
        note: undefined,
      })
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("asks for confirmation before deleting, and deletes only after confirming", async () => {
    renderTable();

    fireEvent.click(screen.getByLabelText("Flere handlinger"));
    fireEvent.click(screen.getByText("Slet"));

    expect(screen.getByText("Slet anmodning?")).toBeInTheDocument();
    expect(deleteMaterialRequestAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Slet permanent"));

    await waitFor(() => expect(deleteMaterialRequestAction).toHaveBeenCalledWith(1));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("closes the delete confirmation without deleting on Annuller", () => {
    renderTable();

    fireEvent.click(screen.getByLabelText("Flere handlinger"));
    fireEvent.click(screen.getByText("Slet"));
    fireEvent.click(screen.getByText("Annuller"));

    expect(screen.queryByText("Slet anmodning?")).not.toBeInTheDocument();
    expect(deleteMaterialRequestAction).not.toHaveBeenCalled();
  });

  it("renders the open menu outside the table's scroll/overflow wrapper so it can't be clipped", () => {
    renderTable();
    fireEvent.click(screen.getByLabelText("Flere handlinger"));

    const menu = screen.getByText("Rediger").closest("div");
    expect(menu?.closest(".overflow-hidden")).toBeNull();
    expect(menu?.closest(".overflow-x-auto")).toBeNull();
  });

  it("shows the actions menu regardless of request status (e.g. already fulfilled)", () => {
    renderTable([{ ...request, status: "fulfilled", decidedAt: new Date("2026-09-02T10:00:00Z") }]);
    fireEvent.click(screen.getByText("Alle"));
    expect(screen.getByLabelText("Flere handlinger")).toBeInTheDocument();
  });
});
