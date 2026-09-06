"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { resetCarpenterPasswordAction } from "@/app/(owner)/medarbejdere/actions";

export function ResetPasswordDialog({ employeeId, employeeName }: { employeeId: number; employeeName: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Nulstil adgangskode
      </Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Nulstil adgangskode for {employeeName}</h3>
            <form
              ref={formRef}
              className="space-y-4"
              action={async (formData) => {
                const result = await resetCarpenterPasswordAction(employeeId, formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  formRef.current?.reset();
                  showToast("Adgangskode nulstillet");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Ny adgangskode</label>
                <Input name="newPassword" type="password" required minLength={6} autoFocus />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Bekræft ny adgangskode</label>
                <Input name="confirmPassword" type="password" required minLength={6} />
              </div>
              {error && <p className="font-body-md text-body-md text-error">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Annuller
                </Button>
                <Button type="submit">Nulstil</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
