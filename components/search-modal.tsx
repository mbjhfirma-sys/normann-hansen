"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";

type ProjectOption = { id: number; name: string; address: string };
type CarpenterOption = { id: number; name: string };
type Result = { kind: "project" | "carpenter"; id: number; label: string; sublabel?: string; href: string };

export function SearchModal({ projects, carpenters }: { projects: ProjectOption[]; carpenters: CarpenterOption[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Ctrl+K / Cmd+K opens the palette from anywhere in the owner app, even
  // while focus is in another field - same convention as Slack/Linear/GitHub.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    const projectResults: Result[] = projects
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q))
      .map((p) => ({ kind: "project" as const, id: p.id, label: p.name, sublabel: p.address, href: `/projekter/${p.id}` }));
    const carpenterResults: Result[] = carpenters
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .map((c) => ({ kind: "carpenter" as const, id: c.id, label: c.name, href: `/medarbejdere/${c.id}` }));
    return [...projectResults, ...carpenterResults];
  }, [query, projects, carpenters]);

  function navigateTo(href: string) {
    setOpen(false);
    router.push(href);
  }

  function handleInputKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selected = results[selectedIndex];
      if (selected) navigateTo(selected.href);
    }
  }

  const projectResults = results.filter((r) => r.kind === "project");
  const carpenterResults = results.filter((r) => r.kind === "carpenter");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden md:flex items-center gap-2.5 px-3.5 py-2 w-56 rounded-[10px] bg-surface-container-low border border-surface-variant text-on-surface-variant hover:bg-surface-container transition-colors"
      >
        <span className="material-symbols-outlined text-[14px]">search</span>
        <span className="flex-1 text-left font-body-md text-body-md text-on-surface-variant">Søg</span>
        <kbd className="font-label-md text-label-md text-on-surface-variant border border-outline-variant rounded px-1.5 py-0.5">
          ⌘K
        </kbd>
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 bg-black/40 flex items-start justify-center z-50 p-4 pt-[15vh]" onClick={() => setOpen(false)}>
            <div
              className="bg-surface-container-lowest rounded-xl w-full max-w-lg shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-surface-variant">
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]">search</span>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedIndex(0);
                  }}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Søg projekter eller medarbejdere..."
                  className="flex-1 bg-transparent outline-none font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant"
                />
                <kbd className="font-label-md text-label-md text-on-surface-variant border border-outline-variant rounded px-1.5 py-0.5">
                  Esc
                </kbd>
              </div>

              <div className="max-h-[50vh] overflow-y-auto">
                {results.length === 0 ? (
                  <p className="font-body-md text-body-md text-on-surface-variant text-center py-8">Ingen resultater</p>
                ) : (
                  <>
                    {projectResults.length > 0 && (
                      <div className="py-2">
                        <p className="font-label-md text-[11px] font-bold text-on-surface-variant uppercase px-4 pb-1">Projekter</p>
                        {projectResults.map((r) => {
                          const index = results.indexOf(r);
                          return (
                            <button
                              key={`project-${r.id}`}
                              type="button"
                              onClick={() => navigateTo(r.href)}
                              onMouseEnter={() => setSelectedIndex(index)}
                              className={`w-full flex items-center gap-2 px-4 py-2 text-left ${
                                index === selectedIndex ? "bg-surface-container" : ""
                              }`}
                            >
                              <span className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0">folder</span>
                              <span className="min-w-0 flex-1">
                                <span className="font-body-md text-body-md text-on-surface block truncate">{r.label}</span>
                                {r.sublabel && (
                                  <span className="font-label-md text-label-md text-on-surface-variant block truncate">{r.sublabel}</span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {carpenterResults.length > 0 && (
                      <div className="py-2 border-t border-surface-variant">
                        <p className="font-label-md text-[11px] font-bold text-on-surface-variant uppercase px-4 pb-1">Medarbejdere</p>
                        {carpenterResults.map((r) => {
                          const index = results.indexOf(r);
                          return (
                            <button
                              key={`carpenter-${r.id}`}
                              type="button"
                              onClick={() => navigateTo(r.href)}
                              onMouseEnter={() => setSelectedIndex(index)}
                              className={`w-full flex items-center gap-2 px-4 py-2 text-left ${
                                index === selectedIndex ? "bg-surface-container" : ""
                              }`}
                            >
                              <Avatar name={r.label} size={20} />
                              <span className="font-body-md text-body-md text-on-surface truncate">{r.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
