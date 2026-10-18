export type MissingRegistration = { userId: number; userName: string };

export function MissingRegistrationsBanner({ missing }: { missing: MissingRegistration[] }) {
  if (missing.length === 0) return null;

  return (
    <div className="bg-error-container/40 border border-error/30 rounded-xl p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="material-symbols-outlined text-error text-[18px]">warning</span>
        <h4 className="font-label-md text-label-md text-error font-bold">Manglende registrering i går</h4>
      </div>
      <ul className="space-y-1">
        {missing.map((m) => (
          <li key={m.userId} className="font-body-md text-body-md text-on-surface">
            {m.userName}
          </li>
        ))}
      </ul>
    </div>
  );
}
