import { requireOwnerSession } from "@/lib/data/session";
import { getCompanySettings, getWeeklyHoursTarget, getOwnProfile } from "@/lib/data/settings";
import { SettingsNavigator } from "@/components/settings/settings-navigator";

export default async function SettingsPage() {
  const session = await requireOwnerSession();
  const [settings, weeklyHoursTarget, profile] = await Promise.all([
    getCompanySettings(session),
    getWeeklyHoursTarget(session),
    getOwnProfile(session),
  ]);

  return (
    <div className="space-y-section-gap">
      <h2 className="font-headline-lg text-headline-lg text-on-surface">Indstillinger</h2>
      <SettingsNavigator companySettings={settings} weeklyHoursTarget={weeklyHoursTarget} profile={profile} />
    </div>
  );
}
