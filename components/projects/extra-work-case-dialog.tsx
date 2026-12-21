"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createExtraWorkCaseAction } from "@/app/(owner)/projekter/actions";
import { ExtraWorkLocationPicker, type ExtraWorkLocationOptions } from "./extra-work-location-picker";

export function ExtraWorkCaseDialog({
  projectId,
  locationOptions,
}: {
  projectId: number;
  locationOptions: ExtraWorkLocationOptions;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button onClick={() => setOpen(true)}>Opret ekstraopgave</Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Ny ekstraopgave</h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Timer logget på en ekstraopgave holdes adskilt fra projektets almindelige produktionstimer.
            </p>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await createExtraWorkCaseAction(formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  showToast("Ekstraopgave oprettet");
                }
              }}
            >
              <ExtraWorkLocationPicker
                options={locationOptions}
                primaryFieldName="projectId"
                defaultPrimaryProjectId={projectId}
              />
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Titel</label>
                <Input name="title" required placeholder="F.eks. Flyt døråbning" />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Beskrivelse (valgfri)</label>
                <Input name="description" />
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
