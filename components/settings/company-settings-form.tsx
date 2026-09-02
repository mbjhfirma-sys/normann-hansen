"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateCompanySettingsAction } from "@/app/(owner)/indstillinger/actions";

interface CompanySettings {
  name: string;
  cvr: string | null;
  address: string | null;
  logoUrl: string | null;
}

export function CompanySettingsForm({ settings }: { settings: CompanySettings | null }) {
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <form
      className="space-y-4"
      action={async (formData) => {
        const result = await updateCompanySettingsAction(formData);
        if (result.error) {
          setError(result.error);
        } else {
          setError(null);
          showToast("Firmaoplysninger gemt");
        }
      }}
    >
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Firmanavn</label>
        <Input name="name" required defaultValue={settings?.name ?? ""} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">CVR</label>
        <Input name="cvr" defaultValue={settings?.cvr ?? ""} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adresse</label>
        <Input name="address" defaultValue={settings?.address ?? ""} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Logo (URL)</label>
        <Input name="logoUrl" defaultValue={settings?.logoUrl ?? ""} />
      </div>
      {error && <p className="font-body-md text-body-md text-error">{error}</p>}
      <div className="flex justify-end pt-2">
        <Button type="submit">Gem</Button>
      </div>
    </form>
  );
}
