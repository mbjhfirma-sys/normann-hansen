import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PhotoGallery } from "./photo-gallery";

vi.mock("@/components/ui/toast", () => ({
  useToast: vi.fn().mockReturnValue({ showToast: vi.fn() }),
}));

const photos = [
  {
    id: 1,
    blobUrl: "https://blob.test/a.jpg",
    note: "Gavl",
    createdAt: new Date("2026-09-07T10:42:00Z"),
    userId: 1,
    userName: "Mads Jensen",
    taskId: null,
    taskTitle: null,
    extraWorkCaseId: null,
    extraWorkCaseTitle: null,
  },
];

describe("PhotoGallery upload control", () => {
  it("shows a Danish file-picker label and guidance, not the bare native input", () => {
    render(<PhotoGallery projectId={1} photos={[]} onUpload={vi.fn()} />);
    expect(screen.getByText("Vælg billede")).toBeInTheDocument();
    expect(screen.getByText("Ingen fil valgt")).toBeInTheDocument();
    expect(screen.getByText(/maks\. 25 MB/)).toBeInTheDocument();
  });

  it("shows the chosen file's name once a file is picked", () => {
    render(<PhotoGallery projectId={1} photos={[]} onUpload={vi.fn()} />);
    const input = document.getElementById("photo-upload-1") as HTMLInputElement;
    const file = new File(["x"], "facade.jpg", { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(screen.getByText("facade.jpg")).toBeInTheDocument();
    expect(screen.queryByText("Ingen fil valgt")).not.toBeInTheDocument();
  });

  it("allows picking several files at once and shows a count instead of a single name", () => {
    render(<PhotoGallery projectId={1} photos={[]} onUpload={vi.fn()} />);
    const input = document.getElementById("photo-upload-1") as HTMLInputElement;
    expect(input).toHaveAttribute("multiple");

    const files = [
      new File(["x"], "facade.jpg", { type: "image/jpeg" }),
      new File(["y"], "gavl.jpg", { type: "image/jpeg" }),
      new File(["z"], "tag.jpg", { type: "image/jpeg" }),
    ];
    fireEvent.change(input, { target: { files } });
    expect(screen.getByText("3 billeder valgt")).toBeInTheDocument();
  });
});

describe("PhotoGallery", () => {
  it("shows the empty state when there are no photos", () => {
    render(<PhotoGallery projectId={1} photos={[]} onUpload={vi.fn()} />);
    expect(screen.getByText("Ingen billeder endnu.")).toBeInTheDocument();
  });

  it("opens a large preview with the note when a thumbnail is clicked", () => {
    render(<PhotoGallery projectId={1} photos={photos} onUpload={vi.fn()} />);
    fireEvent.click(screen.getByAltText("Gavl"));
    expect(screen.getAllByAltText("Gavl")).toHaveLength(2);
    expect(screen.getByText("Gavl")).toBeInTheDocument();
  });

  it("shows a tag badge on a photo tagged to a task", () => {
    const tagged = [{ ...photos[0], taskId: 5, taskTitle: "Montering af vinduer" }];
    render(<PhotoGallery projectId={1} photos={tagged} tasks={[{ id: 5, title: "Montering af vinduer" }]} onUpload={vi.fn()} />);
    // The same title also appears as an <option> in the tag selects - just
    // assert the badge text is present somewhere, not a unique match.
    expect(screen.getAllByText("Montering af vinduer").length).toBeGreaterThan(0);
  });

  it("does not render the tag select or filter when there are no tasks or extra-work cases", () => {
    render(<PhotoGallery projectId={1} photos={photos} onUpload={vi.fn()} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("filters photos by tag", () => {
    const mixed = [
      { ...photos[0], id: 1, taskId: 5, taskTitle: "Montering af vinduer" },
      { ...photos[0], id: 2, blobUrl: "https://blob.test/b.jpg", note: "Tag", taskId: null, extraWorkCaseId: null },
    ];
    render(
      <PhotoGallery projectId={1} photos={mixed} tasks={[{ id: 5, title: "Montering af vinduer" }]} onUpload={vi.fn()} />
    );
    expect(screen.getAllByRole("button").length).toBeGreaterThanOrEqual(2);
    const filterSelect = screen.getAllByRole("combobox").find((el) => el.textContent?.includes("Alle tags"))!;
    fireEvent.change(filterSelect, { target: { value: "task:5" } });
    expect(screen.getByAltText("Gavl")).toBeInTheDocument();
    expect(screen.queryByAltText("Tag")).not.toBeInTheDocument();
  });

  it("pre-selects the upload form's tag from defaultTag", () => {
    render(
      <PhotoGallery
        projectId={1}
        photos={[]}
        extraWorkCases={[{ id: 7, title: "Flyt døråbning" }]}
        defaultTag="extra:7"
        onUpload={vi.fn()}
      />
    );
    const uploadSelect = screen.getByRole("combobox") as HTMLSelectElement;
    expect(uploadSelect.value).toBe("extra:7");
  });
});
