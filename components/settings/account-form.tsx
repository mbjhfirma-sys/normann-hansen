"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateOwnProfileAction } from "@/app/(owner)/indstillinger/actions";

interface OwnProfile {
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
}

export function AccountForm({ profile }: { profile: OwnProfile }) {
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <form
      className="space-y-4"
      action={async (formData) => {
        const result = await updateOwnProfileAction(formData);
        if (result.error) {
          setError(result.error);
        } else {
          setError(null);
          showToast("Profil opdateret");
        }
      }}
    >
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Navn</label>
        <Input name="name" required defaultValue={profile.name} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Brugernavn</label>
        <Input name="username" required defaultValue={profile.username} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">E-mail</label>
        <Input name="email" type="email" required defaultValue={profile.email ?? ""} />
      </div>
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Telefon</label>
        <Input name="phone" type="tel" defaultValue={profile.phone ?? ""} />
      </div>
      {error && <p className="font-body-md text-body-md text-error">{error}</p>}
      <div className="flex justify-end pt-2">
        <Button type="submit">Gem</Button>
      </div>
    </form>
  );
}
