"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateProjectStatusAction, deleteProjectAction } from "@/app/(owner)/projekter/actions";

const STATUS_OPTIONS = [
  { value: "planned", label: "Planlagt" },
  { value: "active", label: "I gang" },
  { value: "completed", label: "Afsluttet" },
];

export function ProjectActionsMenu({ projectId, status }: { projectId: number; status: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  async function handleStatusChange(newStatus: string) {
    setStatusUpdating(true);
    const formData = new FormData();
    formData.set("status", newStatus);
    const result = await updateProjectStatusAction(projectId, formData);
    setStatusUpdating(false);
    if (result.error) {
      showToast(result.error, "error");
    } else {
      router.refresh();
      showToast("Status opdateret");
    }
  }

  async function handleDelete() {
    setDeleting(true);
    const result = await deleteProjectAction(projectId);
    // On success deleteProjectAction redirects and never returns here.
    if (result?.error) {
      setDeleting(false);
      setConfirmOpen(false);
      showToast(result.error, "error");
    }
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={status}
        disabled={statusUpdating}
        onChange={(e) => handleStatusChange(e.target.value)}
        className="bg-surface border border-outline-variant rounded-lg px-3 py-1.5 font-label-md text-label-md text-on-surface focus:outline-none focus:border-primary disabled:opacity-60"
      >
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Button variant="danger" onClick={() => setConfirmOpen(true)}>
        Slet projekt
      </Button>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Slet projekt?</h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Dette sletter projektet permanent, inklusiv alle opgaver, timer, billeder, dokumenter og noter. Handlingen
              kan ikke fortrydes.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)} disabled={deleting}>
                Annuller
              </Button>
              <Button type="button" variant="danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Sletter..." : "Slet permanent"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
