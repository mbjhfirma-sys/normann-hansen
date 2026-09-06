"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";

export function MessageComposer({
  type,
  recipientUserId,
  placeholder,
  onSend,
}: {
  type: "broadcast" | "direct";
  recipientUserId?: number;
  placeholder: string;
  onSend: (formData: FormData) => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const router = useRouter();
  const { showToast } = useToast();

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(formData: FormData) {
    if (!body.trim() && files.length === 0) return;
    setSending(true);
    formData.set("type", type);
    if (recipientUserId != null) formData.set("recipientUserId", String(recipientUserId));
    formData.set("body", body);
    formData.delete("files");
    for (const file of files) formData.append("files", file);

    try {
      await onSend(formData);
      setBody("");
      setFiles([]);
      formRef.current?.reset();
      router.refresh();
    } catch {
      showToast("Kunne ikke sende beskeden", "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <form ref={formRef} action={handleSubmit} className="border-t border-surface-variant p-4">
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {files.map((file, i) => (
            <div key={i} className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant">
              <span className="material-symbols-outlined text-[15px]">
                {file.type.startsWith("image/") ? "image" : "description"}
              </span>
              <span className="font-label-md text-label-md max-w-[140px] truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => removeFile(i)}
                aria-label={`Fjern ${file.name}`}
                className="text-on-surface-variant hover:text-error"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            if (selected.length > 0) setFiles((prev) => [...prev, ...selected]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Vedhæft fil"
          className="p-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low transition-colors shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]">attach_file</span>
        </button>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          rows={1}
          className="flex-1 resize-none bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
        />
        <button
          type="submit"
          disabled={sending || (!body.trim() && files.length === 0)}
          className="p-2.5 rounded-lg bg-primary text-on-primary disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          aria-label="Send"
        >
          <span className="material-symbols-outlined text-[20px]">send</span>
        </button>
      </div>
    </form>
  );
}
