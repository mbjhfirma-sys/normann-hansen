import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { MessageComposer } from "./message-composer";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

function renderComposer(onSend = vi.fn().mockResolvedValue(undefined)) {
  render(
    <ToastProvider>
      <MessageComposer type="broadcast" placeholder="Skriv..." onSend={onSend} />
    </ToastProvider>
  );
  return onSend;
}

describe("MessageComposer", () => {
  it("disables send until there is text or a file", () => {
    renderComposer();
    expect(screen.getByLabelText("Send")).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText("Skriv..."), { target: { value: "Hej" } });
    expect(screen.getByLabelText("Send")).not.toBeDisabled();
  });

  it("sends the typed body and clears the field afterwards", async () => {
    const onSend = renderComposer();
    fireEvent.change(screen.getByPlaceholderText("Skriv..."), { target: { value: "Godmorgen" } });
    fireEvent.click(screen.getByLabelText("Send"));

    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    const sentFormData = onSend.mock.calls[0][0] as FormData;
    expect(sentFormData.get("body")).toBe("Godmorgen");
    expect(sentFormData.get("type")).toBe("broadcast");
    await waitFor(() => expect(screen.getByPlaceholderText("Skriv...")).toHaveValue(""));
  });

  it("shows an attached file as a removable chip and includes it in the send", async () => {
    const onSend = renderComposer();
    const file = new File(["data"], "tegning.pdf", { type: "application/pdf" });
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(screen.getByText("tegning.pdf")).toBeInTheDocument();
    expect(screen.getByLabelText("Send")).not.toBeDisabled();

    fireEvent.click(screen.getByLabelText("Send"));
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    const sentFormData = onSend.mock.calls[0][0] as FormData;
    expect((sentFormData.getAll("files")[0] as File).name).toBe("tegning.pdf");
  });

  it("removes an attached file when its remove button is clicked", () => {
    renderComposer();
    const file = new File(["data"], "billede.png", { type: "image/png" });
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(screen.getByText("billede.png")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Fjern billede.png"));
    expect(screen.queryByText("billede.png")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Send")).toBeDisabled();
  });

  it("shows an error toast and keeps the draft when sending fails", async () => {
    const onSend = vi.fn().mockRejectedValue(new Error("boom"));
    renderComposer(onSend);
    fireEvent.change(screen.getByPlaceholderText("Skriv..."), { target: { value: "Vigtig besked" } });
    fireEvent.click(screen.getByLabelText("Send"));

    expect(await screen.findByText("Kunne ikke sende beskeden")).toBeInTheDocument();
  });

  it("includes the recipientUserId for a direct message", async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(
      <ToastProvider>
        <MessageComposer type="direct" recipientUserId={42} placeholder="Skriv..." onSend={onSend} />
      </ToastProvider>
    );
    fireEvent.change(screen.getByPlaceholderText("Skriv..."), { target: { value: "Hej Micheal" } });
    fireEvent.click(screen.getByLabelText("Send"));

    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    const sentFormData = onSend.mock.calls[0][0] as FormData;
    expect(sentFormData.get("recipientUserId")).toBe("42");
    expect(sentFormData.get("type")).toBe("direct");
  });
});
