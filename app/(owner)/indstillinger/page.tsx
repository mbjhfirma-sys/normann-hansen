import { requireOwnerSession } from "@/lib/data/session";
import { getCompanySettings } from "@/lib/data/settings";
import { CompanySettingsForm } from "@/components/settings/company-settings-form";
import { PasswordForm } from "@/components/settings/password-form";

export default async function SettingsPage() {
  const session = await requireOwnerSession();
  const settings = await getCompanySettings(session);

  return (
    <div className="space-y-section-gap max-w-xl">
      <h2 className="font-headline-lg text-headline-lg text-on-surface">Indstillinger</h2>

      <section className="bg-surface-container-lowest rounded-xl border border-surface-variant p-6 space-y-4">
        <h3 className="font-title-lg text-title-lg text-on-surface">Firmaoplysninger</h3>
        <CompanySettingsForm settings={settings} />
      </section>

      <section className="bg-surface-container-lowest rounded-xl border border-surface-variant p-6 space-y-4">
        <h3 className="font-title-lg text-title-lg text-on-surface">Skift adgangskode</h3>
        <PasswordForm />
      </section>
    </div>
  );
}
