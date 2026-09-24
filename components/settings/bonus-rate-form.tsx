"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateBonusRateAction } from "@/app/(owner)/indstillinger/actions";

export function BonusRateForm({ bonusRatePerHour }: { bonusRatePerHour: number }) {
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <form
      className="space-y-4"
      action={async (formData) => {
        const result = await updateBonusRateAction(formData);
        if (result.error) {
          setError(result.error);
        } else {
          setError(null);
          showToast("Bonusrate opdateret");
        }
      }}
    >
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Bonus pr. time (kr)</label>
        <Input name="bonusRatePerHour" type="number" min={0} step="0.5" required defaultValue={bonusRatePerHour} />
        <p className="font-label-md text-label-md text-on-surface-variant mt-2">
          Bruges til at omregne potentielle bonustimer til kroner på tidsmål-visningen for både dig og medarbejderne.
        </p>
      </div>
      {error && <p className="font-body-md text-body-md text-error">{error}</p>}
      <div className="flex justify-end pt-2">
        <Button type="submit">Gem</Button>
      </div>
    </form>
  );
}
