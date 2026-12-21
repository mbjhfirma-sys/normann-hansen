"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { ExtraWorkCaseRow } from "./extra-work-cases-panel";
import { ExtraWorkLocationPicker, type ExtraWorkLocationOptions } from "./extra-work-location-picker";
import {
  updateExtraWorkCaseAction,
  updateExtraWorkCaseLocationAction,
  deleteExtraWorkCaseAction,
  getExtraWorkCaseHoursAction,
  getExtraWorkLocationOptionsAction,
  type ExtraWorkCaseHoursResult,
} from "@/app/(owner)/projekter/actions";

function formatMinutes(minutes: number): string {
  const hours = minutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} timer`;
}

export function ExtraWorkCaseDetailDialog({
  caseRow,
  projectId,
  onClose,
}: {
  caseRow: ExtraWorkCaseRow;
  projectId: number;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [title, setTitle] = useState(caseRow.title);
  const [description, setDescription] = useState(caseRow.description ?? "");
  const [saving, setSaving] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hours, setHours] = useState<ExtraWorkCaseHoursResult | null>(null);
  const [hoursLoading, setHoursLoading] = useState(true);
  const [locationOptions, setLocationOptions] = useState<ExtraWorkLocationOptions | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setHoursLoading(true);
    getExtraWorkCaseHoursAction(caseRow.id).then((result) => {
      if (!cancelled) {
        setHours(result);
        setHoursLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [caseRow.id]);

  // Scoped to the case's OWN current project, not the page it happens to be
  // viewed from - see getExtraWorkLocationOptionsAction's comment.
  useEffect(() => {
    let cancelled = false;
    setLocationOptions(null);
    setLocationError(null);
    getExtraWorkLocationOptionsAction(caseRow.projectId).then((result) => {
      if (cancelled) return;
      if ("error" in result) setLocationError(result.error);
      else setLocationOptions(result);
    });
    return () => {
      cancelled = true;
    };
  }, [caseRow.projectId]);

  async function handleSave(formData: FormData) {
    setSaving(true);
    setError(null);
    const result = await updateExtraWorkCaseAction(caseRow.id, projectId, formData);
    setSaving(false);
    if (result.error) {
      setError(result.error);
    } else {
      showToast("Ekstraopgave opdateret");
      onClose();
    }
  }

  async function handleMove(formData: FormData) {
    setMoving(true);
    setMoveError(null);
    const result = await updateExtraWorkCaseLocationAction(caseRow.id, caseRow.projectId, formData);
    setMoving(false);
    if (result.error) {
      setMoveError(result.error);
    } else {
      showToast("Ekstraopgave flyttet");
      onClose();
    }
  }

  async function handleDelete() {
    setDeleting(true);
    const result = await deleteExtraWorkCaseAction(caseRow.id, projectId);
    setDeleting(false);
    if (result.error) {
      setConfirmDelete(false);
      showToast(result.error, "error");
    } else {
      showToast("Ekstraopgave slettet");
      onClose();
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-lg space-y-5 max-h-[85vh] overflow-y-auto">
        <h3 className="font-headline-md text-headline-md text-on-surface">Ekstraopgave</h3>

        <form action={handleSave} className="space-y-4">
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Titel</label>
            <Input name="title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Beskrivelse (valgfri)</label>
            <Input name="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <p className="font-body-md text-body-md text-error">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Gemmer..." : "Gem ændringer"}
            </Button>
          </div>
        </form>

        <form action={handleMove} className="space-y-4 border-t border-surface-variant pt-4">
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">Placering</h4>
          {locationError ? (
            <p className="font-body-md text-body-md text-error">{locationError}</p>
          ) : !locationOptions ? (
            <p className="font-body-md text-body-md text-on-surface-variant">Indlæser placering...</p>
          ) : (
            <>
              <ExtraWorkLocationPicker
                options={locationOptions}
                primaryFieldName="newProjectId"
                defaultPrimaryProjectId={caseRow.projectId}
                defaultTagProjectIds={caseRow.tagProjectIds}
              />
              {moveError && <p className="font-body-md text-body-md text-error">{moveError}</p>}
              <div className="flex justify-end gap-2">
                <Button type="submit" variant="secondary" disabled={moving}>
                  {moving ? "Flytter..." : "Flyt"}
                </Button>
              </div>
            </>
          )}
        </form>

        <div className="border-t border-surface-variant pt-4">
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-3">Timer registreret</h4>
          {hoursLoading ? (
            <p className="font-body-md text-body-md text-on-surface-variant">Henter timer...</p>
          ) : hours?.error ? (
            <p className="font-body-md text-body-md text-error">{hours.error}</p>
          ) : hours && hours.entries.length > 0 ? (
            <div className="space-y-2">
              {hours.entries.map((entry) => (
                <div key={entry.userId} className="flex items-center gap-3">
                  <Avatar name={entry.userName} size={28} />
                  <span className="font-body-md text-body-md text-on-surface flex-1 truncate">{entry.userName}</span>
                  <span className="font-label-md text-label-md text-on-surface-variant font-semibold">
                    {formatMinutes(entry.totalMinutes)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 border-t border-surface-variant">
                <span className="font-body-md text-body-md text-on-surface font-semibold">I alt</span>
                <span className="font-body-md text-body-md text-on-surface font-semibold">{formatMinutes(hours.totalMinutes)}</span>
              </div>
            </div>
          ) : (
            <p className="font-body-md text-body-md text-on-surface-variant">Ingen timer registreret endnu.</p>
          )}
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-surface-variant">
          {confirmDelete ? (
            <div className="flex items-center gap-2 w-full justify-between">
              <span className="font-body-md text-body-md text-on-surface-variant">Slet permanent?</span>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                  Annuller
                </Button>
                <Button type="button" variant="danger" onClick={handleDelete} disabled={deleting}>
                  {deleting ? "Sletter..." : "Ja, slet"}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <Button type="button" variant="danger" onClick={() => setConfirmDelete(true)}>
                Slet ekstraopgave
              </Button>
              <div className="flex gap-2">
                <Link
                  href={`/projekter/${projectId}/kvalitetssikring?extraWorkCaseId=${caseRow.id}`}
                  className="px-4 py-2 rounded-lg border border-outline-variant font-title-lg text-title-lg text-on-surface-variant"
                >
                  Tilføj billede
                </Link>
                <Button type="button" variant="secondary" onClick={onClose}>
                  Luk
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
