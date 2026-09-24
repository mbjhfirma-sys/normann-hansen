"use client";

import { useState } from "react";
import { CompanySettingsForm } from "./company-settings-form";
import { AccountForm } from "./account-form";
import { PasswordForm } from "./password-form";
import { WorkHoursForm } from "./work-hours-form";
import { BonusRateForm } from "./bonus-rate-form";
import { IntegrationsPanel } from "./integrations-panel";
import { ExternalContactsPanel } from "./external-contacts-panel";
import { updatePasswordAction } from "@/app/(owner)/indstillinger/actions";

type Section = "firma" | "konto" | "sikkerhed" | "arbejdstid" | "bonus" | "kontakter" | "integrationer";

const SECTIONS: { key: Section; label: string; icon: string; title: string; description: string }[] = [
  { key: "firma", label: "Firma", icon: "domain", title: "Firmaoplysninger", description: "Vises på fakturaer og i appens header." },
  { key: "konto", label: "Konto", icon: "account_circle", title: "Min konto", description: "Dine egne kontaktoplysninger." },
  { key: "sikkerhed", label: "Sikkerhed", icon: "lock", title: "Skift adgangskode", description: "Opdater adgangskoden til din konto." },
  {
    key: "arbejdstid",
    label: "Arbejdstid",
    icon: "schedule",
    title: "Arbejdstid & kapacitet",
    description: "Det ugentlige timemål virksomheden planlægger ud fra.",
  },
  {
    key: "bonus",
    label: "Bonus",
    icon: "payments",
    title: "Bonusrate",
    description: "Kronebeløbet pr. potentiel bonustime på tidsmål-visningen.",
  },
  {
    key: "kontakter",
    label: "Eksterne kontakter",
    icon: "contacts",
    title: "Eksterne kontakter",
    description: "Folk uden en konto i appen (fx ejendomsfunktionærer) - vises for tømrerne på deres Kontakter-side.",
  },
  { key: "integrationer", label: "Integrationer", icon: "cable", title: "Integrationer", description: "Status på tilkoblede tjenester." },
];

interface CompanySettings {
  name: string;
  cvr: string | null;
  address: string | null;
  logoUrl: string | null;
}
interface OwnProfile {
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
}
interface ExternalContact {
  id: number;
  name: string;
  title: string | null;
  phone: string | null;
}

export function SettingsNavigator({
  companySettings,
  weeklyHoursTarget,
  bonusRatePerHour,
  profile,
  externalContacts,
}: {
  companySettings: CompanySettings | null;
  weeklyHoursTarget: number;
  bonusRatePerHour: number;
  profile: OwnProfile;
  externalContacts: ExternalContact[];
}) {
  const [active, setActive] = useState<Section>("firma");
  const activeSection = SECTIONS.find((s) => s.key === active)!;

  return (
    <div className="flex flex-col lg:flex-row gap-gutter items-start">
      <div className="w-full lg:w-52 lg:shrink-0 flex flex-row lg:flex-col gap-0.5 overflow-x-auto">
        {SECTIONS.map((section) => (
          <button
            key={section.key}
            type="button"
            onClick={() => setActive(section.key)}
            className={
              active === section.key
                ? "flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-primary-fixed text-primary font-title-lg text-title-lg font-bold text-left shrink-0 whitespace-nowrap"
                : "flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-on-surface-variant font-title-lg text-title-lg font-medium text-left hover:bg-surface-container-low transition-colors shrink-0 whitespace-nowrap"
            }
          >
            <span className="material-symbols-outlined text-[18px]">{section.icon}</span>
            {section.label}
          </button>
        ))}
      </div>

      <div className="flex-1 max-w-xl w-full">
        <h3 className="font-title-lg text-title-lg text-on-surface">{activeSection.title}</h3>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1 mb-5">{activeSection.description}</p>

        {active === "firma" && <CompanySettingsForm settings={companySettings} />}
        {active === "konto" && <AccountForm profile={profile} />}
        {active === "sikkerhed" && <PasswordForm action={updatePasswordAction} />}
        {active === "arbejdstid" && <WorkHoursForm weeklyHoursTarget={weeklyHoursTarget} />}
        {active === "bonus" && <BonusRateForm bonusRatePerHour={bonusRatePerHour} />}
        {active === "kontakter" && <ExternalContactsPanel contacts={externalContacts} />}
        {active === "integrationer" && <IntegrationsPanel />}
      </div>
    </div>
  );
}
