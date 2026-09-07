"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function MyPhoneForm({
  phone,
  action,
}: {
  phone: string | null;
  action: (formData: FormData) => Promise<{ error?: string }>;
}) {
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <form
      className="flex flex-col sm:flex-row sm:items-end gap-3"
      action={async (formData) => {
        const result = await action(formData);
        if (result.error) {
          setError(result.error);
        } else {
          setError(null);
          showToast("Telefonnummer opdateret");
        }
      }}
    >
      <div className="flex-1">
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Telefonnummer</label>
        <Input name="phone" type="tel" placeholder="+45 20 30 40 50" defaultValue={phone ?? ""} />
        {error && <p className="font-body-md text-body-md text-error mt-1">{error}</p>}
      </div>
      <Button type="submit">Gem</Button>
    </form>
  );
}
