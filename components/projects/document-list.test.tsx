import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { DocumentList } from "./document-list";

vi.mock("@/app/(owner)/projekter/[id]/dokumenter/actions", () => ({
  uploadDocumentAction: vi.fn().mockResolvedValue(undefined),
}));

describe("DocumentList", () => {
  it("shows the empty state when there are no documents", () => {
    render(
      <ToastProvider>
        <DocumentList projectId={1} documents={[]} />
      </ToastProvider>
    );
    expect(screen.getByText("Ingen dokumenter endnu.")).toBeInTheDocument();
  });

  it("links each document to its blob URL", () => {
    render(
      <ToastProvider>
        <DocumentList
          projectId={1}
          documents={[{ id: 1, blobUrl: "https://blob.test/tegning.pdf", filename: "tegning.pdf" }]}
        />
      </ToastProvider>
    );
    expect(screen.getByText("tegning.pdf").closest("a")).toHaveAttribute("href", "https://blob.test/tegning.pdf");
  });
});
