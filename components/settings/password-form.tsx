"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updatePasswordAction } from "@/app/(owner)/indstillinger/actions";

export function PasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <form
      ref={formRef}
      className="space-y-4"
      action={async (formData) => {
        const result = await updatePasswordAction(formData);
        if (result.error) {
          setError(result.error);
        } else {
          setError(null);
          formRef.current?.reset();
          showToast("Adgangskode ændret");
        }
      }}
    >
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Nuværende adgangskode</label>
        <Input name="currentPassword" type="password" required />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Ny adgangskode</label>
        <Input name="newPassword" type="password" required minLength={6} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Bekræft ny adgangskode</label>
        <Input name="confirmPassword" type="password" required minLength={6} />
      </div>
      {error && <p className="font-body-md text-body-md text-error">{error}</p>}
      <div className="flex justify-end pt-2">
        <Button type="submit">Skift adgangskode</Button>
      </div>
    </form>
  );
}
