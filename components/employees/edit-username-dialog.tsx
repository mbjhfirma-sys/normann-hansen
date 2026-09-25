"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateCarpenterUsernameAction } from "@/app/(owner)/medarbejdere/actions";

export function EditUsernameDialog({ employeeId, employeeName, username }: { employeeId: number; employeeName: string; username: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Skift brugernavn
      </Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Skift brugernavn for {employeeName}</h3>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await updateCarpenterUsernameAction(employeeId, formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  router.refresh();
                  showToast("Brugernavn opdateret");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Brugernavn</label>
                <Input name="username" required defaultValue={username} autoFocus />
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
