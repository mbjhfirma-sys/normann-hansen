import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExtraWorkLocationPicker } from "./extra-work-location-picker";

const options = {
  topId: 1,
  topName: "Etape 1",
  bloks: [
    { id: 2, name: "BLOK A" },
    { id: 3, name: "BLOK B" },
  ],
};

describe("ExtraWorkLocationPicker", () => {
  it("lists the top node and every Blok as location options, preselecting the given default", () => {
    render(
      <ExtraWorkLocationPicker options={options} primaryFieldName="projectId" defaultPrimaryProjectId={3} />
    );
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.name).toBe("projectId");
    expect(select.value).toBe("3");
    expect(screen.getByRole("option", { name: /Etape 1/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "BLOK A" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "BLOK B" })).toBeInTheDocument();
  });

  it("offers a tagProjectIds checkbox per Blok, pre-checking the given defaults", () => {
    render(
      <ExtraWorkLocationPicker
        options={options}
        primaryFieldName="projectId"
        defaultPrimaryProjectId={2}
        defaultTagProjectIds={[3]}
      />
    );
    const blokA = screen.getByRole("checkbox", { name: "BLOK A" }) as HTMLInputElement;
    const blokB = screen.getByRole("checkbox", { name: "BLOK B" }) as HTMLInputElement;
    expect(blokA.name).toBe("tagProjectIds");
    expect(blokA.value).toBe("2");
    expect(blokA.checked).toBe(false);
    expect(blokB.checked).toBe(true);
  });

  it("omits the secondary-tag checkboxes entirely when there is only one Blok to choose from", () => {
    render(
      <ExtraWorkLocationPicker
        options={{ topId: 1, topName: "Etape 1", bloks: [{ id: 2, name: "BLOK A" }] }}
        primaryFieldName="projectId"
        defaultPrimaryProjectId={2}
      />
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
