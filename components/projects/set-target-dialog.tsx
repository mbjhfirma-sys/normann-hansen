"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateProjectTargetAction } from "@/app/(owner)/projekter/actions";

export function SetTargetDialog({ projectId, targetMinutes }: { projectId: number; targetMinutes: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {targetMinutes != null ? "Rediger tidsmål" : "Sæt tidsmål"}
      </Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Tidsmål</h3>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await updateProjectTargetAction(projectId, formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  router.refresh();
                  showToast("Tidsmål opdateret");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Timer</label>
                <Input
                  name="targetHours"
                  type="number"
                  step="0.5"
                  min="0.5"
                  defaultValue={targetMinutes != null ? targetMinutes / 60 : ""}
                  placeholder="f.eks. 200"
                />
                <p className="font-label-md text-label-md text-on-surface-variant mt-1">Lad feltet stå tomt for at fjerne tidsmålet.</p>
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
