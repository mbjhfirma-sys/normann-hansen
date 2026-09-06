"use client";

import { useMemo, useState } from "react";
import { EmployeeCard, type Employee } from "./employee-card";
import { NewEmployeeDialog } from "./new-employee-dialog";

export function EmployeeRoster({ employees, weeklyHoursTarget }: { employees: Employee[]; weeklyHoursTarget: number }) {
  const [search, setSearch] = useState("");
  const weeklyTargetMinutes = weeklyHoursTarget * 60;

  const filtered = useMemo(() => {
    const searchLower = search.trim().toLowerCase();
    if (!searchLower) return employees;
    return employees.filter((e) => e.name.toLowerCase().includes(searchLower));
  }, [employees, search]);

  const workingCount = employees.filter((e) => e.status === "working").length;
  const totalMinutes = employees.reduce((sum, e) => sum + e.totalMinutes, 0);
  const avgMinutes = employees.length > 0 ? totalMinutes / employees.length : 0;
  const overCount = employees.filter((e) => e.totalMinutes > weeklyTargetMinutes).length;

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline-lg text-headline-lg text-on-surface">Medarbejdere</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            {employees.length} håndværker{employees.length === 1 ? "" : "e"} &middot; team-overblik i realtid
          </p>
        </div>
        <div className="flex items-center gap-3 min-w-0 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant w-full sm:w-56 min-w-0">
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">search</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Søg medarbejder"
              className="flex-1 min-w-0 bg-transparent outline-none font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant"
            />
          </div>
          <NewEmployeeDialog />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest border border-surface-variant rounded-2xl p-4">
          <div className="font-headline-md text-[22px] font-extrabold text-primary leading-none">{workingCount}</div>
          <div className="font-label-md text-label-md text-on-surface-variant mt-1">Arbejder nu</div>
        </div>
        <div className="bg-surface-container-lowest border border-surface-variant rounded-2xl p-4">
          <div className="font-headline-md text-[22px] font-extrabold text-on-surface leading-none">{Math.round(totalMinutes / 60)} t</div>
          <div className="font-label-md text-label-md text-on-surface-variant mt-1">Timer denne uge</div>
        </div>
        <div className="bg-surface-container-lowest border border-surface-variant rounded-2xl p-4">
          <div className="font-headline-md text-[22px] font-extrabold text-on-surface leading-none">{Math.round(avgMinutes / 60)} t</div>
          <div className="font-label-md text-label-md text-on-surface-variant mt-1">Gennemsnit/person</div>
        </div>
        <div className="bg-error-container/40 border border-error/30 rounded-2xl p-4">
          <div className="font-headline-md text-[22px] font-extrabold text-error leading-none">{overCount}</div>
          <div className="font-label-md text-label-md text-error mt-1">Over {weeklyHoursTarget} t</div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen medarbejdere fundet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter">
          {filtered.map((employee) => (
            <EmployeeCard key={employee.id} employee={employee} weeklyHoursTarget={weeklyHoursTarget} />
          ))}
        </div>
      )}
    </div>
  );
}
