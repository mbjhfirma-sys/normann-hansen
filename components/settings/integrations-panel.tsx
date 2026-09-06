const INTEGRATIONS = [
  { name: "Vejrdata (Open-Meteo)", status: "Live" },
  { name: "e-conomic (bogføring)", status: "Ikke forbundet" },
];

export function IntegrationsPanel() {
  return (
    <div className="flex flex-col gap-2">
      {INTEGRATIONS.map((integration) => (
        <div
          key={integration.name}
          className="flex items-center justify-between px-4 py-3 rounded-lg bg-surface-container-low"
        >
          <span className="font-body-md text-body-md text-on-surface">{integration.name}</span>
          <span
            className={
              integration.status === "Live"
                ? "font-label-md text-label-md font-semibold text-[#0F7A3D]"
                : "font-label-md text-label-md text-on-surface-variant"
            }
          >
            {integration.status}
          </span>
        </div>
      ))}
    </div>
  );
}
