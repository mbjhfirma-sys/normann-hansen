"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createCarpenterAction } from "@/app/(owner)/medarbejdere/actions";

export function NewEmployeeDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button onClick={() => setOpen(true)}>Tilføj medarbejder</Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Tilføj medarbejder</h3>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await createCarpenterAction(formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  showToast("Medarbejder tilføjet");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Navn</label>
                <Input name="name" required />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Brugernavn</label>
                <Input name="username" type="text" autoCapitalize="none" autoCorrect="off" required minLength={3} maxLength={30} />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adgangskode</label>
                <Input name="password" type="password" required minLength={6} />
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
