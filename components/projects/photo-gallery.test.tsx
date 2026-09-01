import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PhotoGallery } from "./photo-gallery";

vi.mock("@/app/(owner)/projekter/[id]/billeder/actions", () => ({
  uploadPhotoAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: vi.fn().mockReturnValue({ showToast: vi.fn() }),
}));

const photos = [{ id: 1, blobUrl: "https://blob.test/a.jpg", note: "Gavl" }];

describe("PhotoGallery", () => {
  it("shows the empty state when there are no photos", () => {
    render(<PhotoGallery projectId={1} photos={[]} />);
    expect(screen.getByText("Ingen billeder endnu.")).toBeInTheDocument();
  });

  it("opens a large preview with the note when a thumbnail is clicked", () => {
    render(<PhotoGallery projectId={1} photos={photos} />);
    fireEvent.click(screen.getByAltText("Gavl"));
    expect(screen.getAllByAltText("Gavl")).toHaveLength(2);
    expect(screen.getByText("Gavl")).toBeInTheDocument();
  });
});
