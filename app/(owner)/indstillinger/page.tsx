import { requireOwnerSession } from "@/lib/data/session";
import { getCompanySettings, getWeeklyHoursTarget, getBonusRatePerHour, getOwnProfile } from "@/lib/data/settings";
import { listExternalContacts } from "@/lib/data/external-contacts";
import { SettingsNavigator } from "@/components/settings/settings-navigator";

export default async function SettingsPage() {
  const session = await requireOwnerSession();
  const [settings, weeklyHoursTarget, bonusRatePerHour, profile, externalContacts] = await Promise.all([
    getCompanySettings(session),
    getWeeklyHoursTarget(session),
    getBonusRatePerHour(session),
    getOwnProfile(session),
    listExternalContacts(session),
  ]);

  return (
    <div className="space-y-section-gap">
      <h2 className="font-headline-lg text-headline-lg text-on-surface">Indstillinger</h2>
      <SettingsNavigator
        companySettings={settings}
        weeklyHoursTarget={weeklyHoursTarget}
        bonusRatePerHour={bonusRatePerHour}
        profile={profile}
        externalContacts={externalContacts}
      />
    </div>
  );
}
