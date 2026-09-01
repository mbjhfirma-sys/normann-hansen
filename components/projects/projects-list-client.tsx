"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { ProjectCard } from "./project-card";
import { NewProjectDialog } from "./new-project-dialog";

type Filter = "all" | "active" | "planned" | "completed";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Alle" },
  { key: "active", label: "Aktive" },
  { key: "planned", label: "Kommende" },
  { key: "completed", label: "Afsluttede" },
];

interface Project {
  id: number;
  name: string;
  address: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
}

export function ProjectsListClient({ projects }: { projects: Project[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const matchesFilter = filter === "all" || p.status === filter;
      const matchesSearch =
        search.trim() === "" ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.address.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [projects, search, filter]);

  return (
    <div className="space-y-section-gap">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Projekter</h2>
        <NewProjectDialog />
      </div>
      <div className="flex flex-col md:flex-row gap-4 md:items-center">
        <Input
          placeholder="Søg projekter..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="md:w-64"
        />
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={
                filter === f.key
                  ? "px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md"
                  : "px-4 py-2 rounded-lg border border-outline-variant text-on-surface-variant font-label-md text-label-md"
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen projekter fundet.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-gutter">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
