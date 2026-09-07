import { requireSession } from "@/lib/data/session";
import { getOwnProfile } from "@/lib/data/settings";
import { PasswordForm } from "@/components/settings/password-form";
import { MyPhoneForm } from "@/components/settings/my-phone-form";
import { changeOwnPasswordAction, updateMyPhoneAction } from "./actions";

export default async function CarpenterSettingsPage() {
  const session = await requireSession();
  const profile = await getOwnProfile(session);

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Indstillinger</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          {profile.name} &middot; @{profile.username}
        </p>
      </div>

      <div className="max-w-md">
        <h3 className="font-title-lg text-title-lg text-on-surface mb-1">Kontaktoplysninger</h3>
        <p className="font-body-md text-body-md text-on-surface-variant mb-4">
          Vises for kollegaer på Kontakter-siden, så de kan ringe eller skrive til dig.
        </p>
        <MyPhoneForm phone={profile.phone} action={updateMyPhoneAction} />
      </div>

      <div className="max-w-md">
        <h3 className="font-title-lg text-title-lg text-on-surface mb-1">Skift adgangskode</h3>
        <p className="font-body-md text-body-md text-on-surface-variant mb-4">Opdater adgangskoden til din konto.</p>
        <PasswordForm action={changeOwnPasswordAction} />
      </div>
    </div>
  );
}
