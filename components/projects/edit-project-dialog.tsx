"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateProjectAction } from "@/app/(owner)/projekter/actions";

export function EditProjectDialog({
  projectId,
  name,
  address,
  description,
  startDate,
  endDate,
}: {
  projectId: number;
  name: string;
  address: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Rediger
      </Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Rediger projekt</h3>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await updateProjectAction(projectId, formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  router.refresh();
                  showToast("Projekt opdateret");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Navn</label>
                <Input name="name" defaultValue={name} required />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adresse</label>
                <Input name="address" defaultValue={address} required />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Beskrivelse</label>
                <textarea
                  name="description"
                  defaultValue={description ?? ""}
                  rows={3}
                  className="w-full bg-surface border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
                  <Input name="startDate" type="date" defaultValue={startDate ?? ""} />
                </div>
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
                  <Input name="endDate" type="date" defaultValue={endDate ?? ""} />
                </div>
              </div>
              {error && <p className="font-body-md text-body-md text-error">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Annuller
                </Button>
                <Button type="submit">Gem</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
