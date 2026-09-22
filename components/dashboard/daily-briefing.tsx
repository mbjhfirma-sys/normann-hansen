export function DailyBriefing({
  dayLabel,
  loggedCount,
  totalCarpenters,
  activeProjectsCount,
  notificationCount,
}: {
  dayLabel: string;
  loggedCount: number;
  totalCarpenters: number;
  activeProjectsCount: number;
  notificationCount: number;
}) {
  const attentionSentence =
    notificationCount === 0
      ? "Ingen sager kræver din opmærksomhed lige nu."
      : notificationCount === 1
        ? "1 sag kræver din opmærksomhed — se klokken øverst til højre."
        : `${notificationCount} sager kræver din opmærksomhed — se klokken øverst til højre.`;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-primary to-primary-container p-6 text-on-primary flex flex-col sm:flex-row justify-between sm:items-center gap-6">
      <div className="max-w-2xl">
        <p className="font-label-md text-label-md text-on-primary-fixed uppercase tracking-wider mb-2">
          Dagens overblik · {dayLabel}
        </p>
        <p className="font-body-lg text-body-lg leading-relaxed">
          {loggedCount} af {totalCarpenters} medarbejdere har registreret timer i dag. {attentionSentence}
        </p>
      </div>
      <div className="flex gap-3 shrink-0">
        <div className="bg-white/15 rounded-xl px-5 py-3 text-center">
          <div className="font-headline-md text-headline-md font-bold">
            {loggedCount}/{totalCarpenters}
          </div>
          <div className="font-label-md text-[10px] text-on-primary-fixed">REGISTRERET I DAG</div>
        </div>
        <div className="bg-white/15 rounded-xl px-5 py-3 text-center">
          <div className="font-headline-md text-headline-md font-bold">{activeProjectsCount}</div>
          <div className="font-label-md text-[10px] text-on-primary-fixed">PROJEKTER</div>
        </div>
      </div>
    </div>
  );
}
