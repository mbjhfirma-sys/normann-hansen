"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateWorkHoursAction } from "@/app/(owner)/indstillinger/actions";

export function WorkHoursForm({ weeklyHoursTarget }: { weeklyHoursTarget: number }) {
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <form
      className="space-y-4"
      action={async (formData) => {
        const result = await updateWorkHoursAction(formData);
        if (result.error) {
          setError(result.error);
        } else {
          setError(null);
          showToast("Arbejdstid opdateret");
        }
      }}
    >
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Standard timer om ugen</label>
        <Input name="weeklyHoursTarget" type="number" min={1} max={80} required defaultValue={weeklyHoursTarget} />
        <p className="font-label-md text-label-md text-on-surface-variant mt-2">
          Bruges som mål i kapacitetsvisningen i Kalender og på Medarbejdere-siden — timer ud over dette flages som overarbejde.
        </p>
      </div>
      {error && <p className="font-body-md text-body-md text-error">{error}</p>}
      <div className="flex justify-end pt-2">
        <Button type="submit">Gem</Button>
      </div>
    </form>
  );
}
