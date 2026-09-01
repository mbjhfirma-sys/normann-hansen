import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToastProvider, useToast } from "./toast";

function TestButton() {
  const { showToast } = useToast();
  return <button onClick={() => showToast("Ændringer gemt")}>Trigger</button>;
}

describe("Toast", () => {
  it("shows a toast message when showToast is called", () => {
    render(
      <ToastProvider>
        <TestButton />
      </ToastProvider>
    );
    fireEvent.click(screen.getByText("Trigger"));
    expect(screen.getByText("Ændringer gemt")).toBeInTheDocument();
  });
});
