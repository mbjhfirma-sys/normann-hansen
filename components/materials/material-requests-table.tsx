"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatRelativeCopenhagen } from "@/lib/time";
import {
  decideMaterialRequestAction,
  deleteMaterialRequestAction,
  markFulfilledAction,
  updateMaterialRequestAction,
} from "@/app/(owner)/materialer/actions";

type Status = "pending" | "approved" | "rejected" | "fulfilled";
type Urgency = "normal" | "urgent";
type StatusFilter = "all" | Status;

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "Alle" },
  { key: "pending", label: "Afventer" },
  { key: "approved", label: "Godkendt" },
  { key: "rejected", label: "Afvist" },
  { key: "fulfilled", label: "Leveret" },
];

const STATUS_LABEL: Record<Status, string> = {
  pending: "Afventer",
  approved: "Godkendt",
  rejected: "Afvist",
  fulfilled: "Leveret",
};

const STATUS_BADGE_VARIANT: Record<Status, "neutral" | "primary" | "error" | "success"> = {
  pending: "neutral",
  approved: "primary",
  rejected: "error",
  fulfilled: "success",
};

export interface MaterialRequestRow {
  id: number;
  item: string;
  quantity: string;
  urgency: Urgency;
  note: string | null;
  status: Status;
  createdAt: Date;
  decidedAt: Date | null;
  projectId: number;
  projectName: string;
  requestedByName: string;
}

export function MaterialRequestsTable({
  requests,
  showProjectColumn = true,
  readOnly = false,
  projectLinkBase = "/projekter",
}: {
  requests: MaterialRequestRow[];
  showProjectColumn?: boolean;
  readOnly?: boolean;
  /** Owner pages link a request's project to `/projekter/{id}/...` (the admin route); carpenter
   * pages must link to `/mine-projekter/{id}/...` instead, or the link 404s/redirects for them. */
  projectLinkBase?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("pending");
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [openMenu, setOpenMenu] = useState<{ request: MaterialRequestRow; top: number; right: number } | null>(null);
  const [editTarget, setEditTarget] = useState<MaterialRequestRow | null>(null);
  const [editItem, setEditItem] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editUrgency, setEditUrgency] = useState<Urgency>("normal");
  const [editNote, setEditNote] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MaterialRequestRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const counts = useMemo(() => {
    const byStatus: Record<Status, number> = { pending: 0, approved: 0, rejected: 0, fulfilled: 0 };
    for (const r of requests) byStatus[r.status]++;
    return byStatus;
  }, [requests]);

  const filtered = useMemo(() => {
    const searchLower = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesStatus = filter === "all" || r.status === filter;
      const matchesSearch =
        !searchLower ||
        r.item.toLowerCase().includes(searchLower) ||
        (showProjectColumn && r.projectName.toLowerCase().includes(searchLower)) ||
        r.requestedByName.toLowerCase().includes(searchLower);
      return matchesStatus && matchesSearch;
    });
  }, [requests, search, filter, showProjectColumn]);

  async function handleDecide(id: number, decision: "approved" | "rejected") {
    setPendingActionId(id);
    try {
      await decideMaterialRequestAction(id, decision);
      router.refresh();
      showToast(decision === "approved" ? "Anmodning godkendt" : "Anmodning afvist");
    } catch {
      showToast("Kunne ikke opdatere anmodningen", "error");
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleFulfilled(id: number) {
    setPendingActionId(id);
    try {
      await markFulfilledAction(id);
      router.refresh();
      showToast("Markeret som leveret");
    } catch {
      showToast("Kunne ikke opdatere anmodningen", "error");
    } finally {
      setPendingActionId(null);
    }
  }

  function openEdit(request: MaterialRequestRow) {
    setOpenMenu(null);
    setEditTarget(request);
    setEditItem(request.item);
    setEditQuantity(request.quantity);
    setEditUrgency(request.urgency);
    setEditNote(request.note ?? "");
  }

  async function handleSaveEdit() {
    if (!editTarget || !editItem.trim() || !editQuantity.trim()) return;
    setEditSaving(true);
    try {
      await updateMaterialRequestAction(editTarget.id, {
        item: editItem.trim(),
        quantity: editQuantity.trim(),
        urgency: editUrgency,
        note: editNote.trim() || undefined,
      });
      setEditTarget(null);
      router.refresh();
      showToast("Anmodning opdateret");
    } catch (err) {
      showToast(err instanceof Error && err.message ? err.message : "Kunne ikke opdatere anmodningen", "error");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMaterialRequestAction(deleteTarget.id);
      setDeleteTarget(null);
      router.refresh();
      showToast("Anmodning slettet");
    } catch (err) {
      showToast(err instanceof Error && err.message ? err.message : "Kunne ikke slette anmodningen", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant w-full sm:w-64 min-w-0">
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant">search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={showProjectColumn ? "Søg vare, projekt eller person" : "Søg vare eller person"}
            className="flex-1 min-w-0 bg-transparent outline-none font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={
                filter === f.key
                  ? "px-3.5 py-1.5 rounded-full bg-on-surface text-surface font-label-md text-label-md font-semibold"
                  : "px-3.5 py-1.5 rounded-full border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold"
              }
            >
              {f.label}
              {f.key !== "all" ? ` (${counts[f.key]})` : ""}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-surface-variant overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full text-left border-collapse ${showProjectColumn ? "min-w-[880px]" : "min-w-[720px]"}`}>
            <thead>
              <tr className="bg-surface-container-low border-b border-surface-container-high">
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Vare</th>
                {showProjectColumn && (
                  <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Projekt</th>
                )}
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Anmodet af</th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Prioritet</th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Oprettet</th>
                <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Status</th>
                {!readOnly && (
                  <th className="p-4 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Handling</th>
                )}
              </tr>
            </thead>
            <tbody className="font-body-md text-body-md text-on-surface">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={(showProjectColumn ? 6 : 5) + (readOnly ? 0 : 1)}
                    className="p-8 text-center text-on-surface-variant"
                  >
                    Ingen anmodninger fundet.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const isUrgentPending = r.urgency === "urgent" && r.status === "pending";
                  const busy = pendingActionId === r.id;
                  return (
                    <tr
                      key={r.id}
                      className={`border-b border-surface-container-high last:border-b-0 hover:bg-surface-bright transition-colors ${
                        isUrgentPending ? "bg-error-container/20" : ""
                      }`}
                    >
                      <td className="p-4">
                        <p className="font-semibold text-on-surface">{r.item}</p>
                        <p className="font-label-md text-label-md text-on-surface-variant">{r.quantity}</p>
                      </td>
                      {showProjectColumn && (
                        <td className="p-4">
                          <Link href={`${projectLinkBase}/${r.projectId}/materialer`} className="text-primary hover:underline">
                            {r.projectName}
                          </Link>
                        </td>
                      )}
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <Avatar name={r.requestedByName} size={28} />
                          <span>{r.requestedByName}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        {r.urgency === "urgent" ? (
                          <Badge variant="error">⚠ Haster</Badge>
                        ) : (
                          <Badge variant="neutral">Normal</Badge>
                        )}
                      </td>
                      <td className="p-4 text-on-surface-variant">{formatRelativeCopenhagen(r.createdAt)}</td>
                      <td className="p-4">
                        <Badge variant={STATUS_BADGE_VARIANT[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                      </td>
                      {!readOnly && (
                        <td className="p-4">
                          <div className="flex items-center gap-1.5">
                            {r.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDecide(r.id, "approved")}
                                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-on-primary-fixed-variant transition-colors disabled:opacity-40"
                                >
                                  Godkend
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDecide(r.id, "rejected")}
                                  className="px-3 py-1.5 rounded-lg border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold hover:bg-surface-container-low transition-colors disabled:opacity-40"
                                >
                                  Afvis
                                </button>
                              </>
                            )}
                            {r.status === "approved" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleFulfilled(r.id)}
                                className="px-3 py-1.5 rounded-lg border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold hover:bg-surface-container-low transition-colors disabled:opacity-40 flex items-center gap-1.5"
                              >
                                <span className="material-symbols-outlined text-[16px]">local_shipping</span> Marker leveret
                              </button>
                            )}
                            {(r.status === "rejected" || r.status === "fulfilled") && (
                              <span className="font-label-md text-label-md text-on-surface-variant">
                                {r.decidedAt ? formatRelativeCopenhagen(r.decidedAt) : "–"}
                              </span>
                            )}
                            <button
                              type="button"
                              aria-label="Flere handlinger"
                              className="text-outline hover:text-primary transition-colors ml-auto"
                              onClick={(e) => {
                                if (openMenu?.request.id === r.id) {
                                  setOpenMenu(null);
                                  return;
                                }
                                const rect = e.currentTarget.getBoundingClientRect();
                                setOpenMenu({
                                  request: r,
                                  top: rect.bottom + 4,
                                  right: window.innerWidth - rect.right,
                                });
                              }}
                            >
                              <span className="material-symbols-outlined text-[20px]">more_vert</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {openMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpenMenu(null)} />
            <div
              style={{ top: openMenu.top, right: openMenu.right }}
              className="fixed z-50 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-md py-1 w-32"
            >
              <button
                type="button"
                className="w-full text-left px-4 py-2 font-body-md text-body-md text-on-surface hover:bg-surface-container-low"
                onClick={() => openEdit(openMenu.request)}
              >
                Rediger
              </button>
              <button
                type="button"
                className="w-full text-left px-4 py-2 font-body-md text-body-md text-error hover:bg-surface-container-low"
                onClick={() => {
                  setDeleteTarget(openMenu.request);
                  setOpenMenu(null);
                }}
              >
                Slet
              </button>
            </div>
          </>,
          document.body
        )}

      {editTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Rediger anmodning</h3>
            <div className="space-y-3">
              <Input placeholder="Vare" value={editItem} onChange={(e) => setEditItem(e.target.value)} />
              <Input placeholder="Mængde" value={editQuantity} onChange={(e) => setEditQuantity(e.target.value)} />
              <select
                value={editUrgency}
                onChange={(e) => setEditUrgency(e.target.value as Urgency)}
                className="w-full bg-surface border border-outline-variant rounded-lg py-2 px-3 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
              >
                <option value="normal">Normal</option>
                <option value="urgent">Haster</option>
              </select>
              <Input placeholder="Note (valgfri)" value={editNote} onChange={(e) => setEditNote(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditTarget(null)} disabled={editSaving}>
                Annuller
              </Button>
              <Button type="button" onClick={handleSaveEdit} disabled={editSaving || !editItem.trim() || !editQuantity.trim()}>
                {editSaving ? "Gemmer..." : "Gem"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Slet anmodning?</h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Dette sletter {deleteTarget.requestedByName}s anmodning om &quot;{deleteTarget.item}&quot; ({deleteTarget.quantity})
              permanent. Handlingen kan ikke fortrydes.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Annuller
              </Button>
              <Button type="button" variant="danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Sletter..." : "Slet permanent"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
