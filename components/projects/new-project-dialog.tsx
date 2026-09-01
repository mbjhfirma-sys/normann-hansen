"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createProjectAction } from "@/app/(owner)/projekter/actions";

export function NewProjectDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button onClick={() => setOpen(true)}>Nyt projekt</Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Nyt projekt</h3>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await createProjectAction(formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  showToast("Projekt oprettet");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Navn</label>
                <Input name="name" required />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adresse</label>
                <Input name="address" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
                  <Input name="startDate" type="date" />
                </div>
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
                  <Input name="endDate" type="date" />
                </div>
              </div>
              {error && <p className="font-body-md text-body-md text-error">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Annuller
                </Button>
                <Button type="submit">Opret</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
