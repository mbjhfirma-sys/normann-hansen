"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { StatCard } from "@/components/projects/stat-card";
import { formatRelativeCopenhagen } from "@/lib/time";
import { isLikelyImageUrl } from "@/lib/is-likely-image-file";

interface Photo {
  id: number;
  blobUrl: string;
  note: string | null;
  createdAt: Date;
  userId: number;
  userName: string;
  taskId: number | null;
  taskTitle: string | null;
  extraWorkCaseId: number | null;
  extraWorkCaseTitle: string | null;
}
interface TaskOption {
  id: number;
  title: string;
}
interface ExtraWorkCaseOption {
  id: number;
  title: string;
}

export function PhotoGallery({
  projectId,
  photos,
  tasks = [],
  extraWorkCases = [],
  defaultTag,
  onUpload,
}: {
  projectId: number;
  photos: Photo[];
  tasks?: TaskOption[];
  extraWorkCases?: ExtraWorkCaseOption[];
  defaultTag?: string;
  onUpload: (projectId: number, formData: FormData) => Promise<void>;
}) {
  const [preview, setPreview] = useState<Photo | null>(null);
  const [filterTag, setFilterTag] = useState("");
  const [filterUploaderId, setFilterUploaderId] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const { showToast } = useToast();
  const fileInputId = `photo-upload-${projectId}`;

  const contributorCount = new Set(photos.map((p) => p.userName)).size;
  const uploaders = useMemo(() => {
    const byId = new Map(photos.map((p) => [p.userId, p.userName]));
    return [...byId.entries()].map(([id, name]) => ({ id, name }));
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (filterTag) {
        const [kind, idStr] = filterTag.split(":");
        const id = Number(idStr);
        if (kind === "task" && p.taskId !== id) return false;
        if (kind === "extra" && p.extraWorkCaseId !== id) return false;
      }
      if (filterUploaderId && p.userId !== Number(filterUploaderId)) return false;
      return true;
    });
  }, [photos, filterTag, filterUploaderId]);

  const hasTagOptions = tasks.length > 0 || extraWorkCases.length > 0;

  return (
    <div className="space-y-gutter">
      {photos.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard icon="photo_camera" label="Billeder i alt" value={photos.length} />
          <StatCard icon="schedule" label="Seneste upload" value={formatRelativeCopenhagen(photos[0].createdAt)} sublabel={photos[0].userName} />
          <StatCard icon="group" label="Bidragydere" value={contributorCount} />
        </div>
      )}

      <form
        className="flex flex-wrap gap-2 items-center bg-surface-container-lowest border border-surface-variant rounded-xl p-4"
        action={async (formData) => {
          const count = selectedFiles.length;
          try {
            await onUpload(projectId, formData);
          } catch (err) {
            // Surface the real reason (wrong file type, size, a network
            // failure, etc.) instead of a generic message that gives no clue
            // why the upload actually failed.
            showToast(err instanceof Error && err.message ? err.message : "Kunne ikke uploade billedet", "error");
            return;
          }
          setSelectedFiles([]);
          showToast(count > 1 ? `${count} billeder uploadet` : "Billede uploadet");
        }}
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <label
              htmlFor={fileInputId}
              className="shrink-0 cursor-pointer px-3.5 py-2 rounded-lg border border-outline-variant bg-surface font-label-md text-label-md text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              Vælg billede
            </label>
            <input
              id={fileInputId}
              type="file"
              name="file"
              accept="image/*"
              multiple
              required
              className="sr-only"
              onChange={(e) => setSelectedFiles(e.target.files ? Array.from(e.target.files).map((f) => f.name) : [])}
            />
            <span className="font-body-md text-body-md text-on-surface-variant truncate max-w-[160px]">
              {selectedFiles.length === 0
                ? "Ingen fil valgt"
                : selectedFiles.length === 1
                  ? selectedFiles[0]
                  : `${selectedFiles.length} billeder valgt`}
            </span>
          </div>
          <p className="font-label-md text-[11px] text-on-surface-variant/70">
            Billeder (JPG, PNG, HEIC m.fl.), maks. 25 MB hver. Vælg flere ad gangen for at uploade dem samlet.
          </p>
        </div>
        <Input name="note" placeholder="Note (valgfri)" className="flex-1 min-w-[160px]" />
        {hasTagOptions && (
          <select
            name="tag"
            defaultValue={defaultTag ?? ""}
            className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
          >
            <option value="">Ingen tag</option>
            {tasks.length > 0 && (
              <optgroup label="Opgaver">
                {tasks.map((t) => (
                  <option key={`task:${t.id}`} value={`task:${t.id}`}>
                    {t.title}
                  </option>
                ))}
              </optgroup>
            )}
            {extraWorkCases.length > 0 && (
              <optgroup label="Ekstraopgaver">
                {extraWorkCases.map((c) => (
                  <option key={`extra:${c.id}`} value={`extra:${c.id}`}>
                    {c.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        )}
        <Button type="submit">Upload</Button>
      </form>

      {photos.length > 0 && (hasTagOptions || uploaders.length > 1) && (
        <div className="flex flex-wrap gap-2">
          {hasTagOptions && (
            <select
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
            >
              <option value="">Alle tags</option>
              {tasks.length > 0 && (
                <optgroup label="Opgaver">
                  {tasks.map((t) => (
                    <option key={`task:${t.id}`} value={`task:${t.id}`}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {extraWorkCases.length > 0 && (
                <optgroup label="Ekstraopgaver">
                  {extraWorkCases.map((c) => (
                    <option key={`extra:${c.id}`} value={`extra:${c.id}`}>
                      {c.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}
          {uploaders.length > 1 && (
            <select
              value={filterUploaderId}
              onChange={(e) => setFilterUploaderId(e.target.value)}
              className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1.5 font-label-md text-label-md text-on-surface"
            >
              <option value="">Alle medarbejdere</option>
              {uploaders.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {photos.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen billeder endnu.</p>
      ) : filteredPhotos.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen billeder matcher filtret.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-gutter">
          {filteredPhotos.map((photo) => {
            const isImage = isLikelyImageUrl(photo.blobUrl);
            const tagLabel = photo.taskTitle ?? photo.extraWorkCaseTitle;
            return (
              <button
                key={photo.id}
                onClick={() => (isImage ? setPreview(photo) : window.open(photo.blobUrl, "_blank", "noopener"))}
                className="text-left rounded-lg border border-surface-variant overflow-hidden bg-surface-container-lowest hover:shadow-md transition-shadow"
              >
                <div className="aspect-square overflow-hidden relative">
                  {isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo.blobUrl} alt={photo.note ?? "Projektbillede"} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-surface-container text-on-surface-variant">
                      <span className="material-symbols-outlined text-[32px]">description</span>
                      <span className="font-label-md text-[10px]">Åbn fil</span>
                    </div>
                  )}
                  {tagLabel && (
                    <span className="absolute top-1.5 left-1.5 bg-surface/90 rounded-full px-2 py-0.5 font-label-md text-[10px] text-on-surface truncate max-w-[90%]">
                      {tagLabel}
                    </span>
                  )}
                </div>
                <div className="px-2.5 py-2">
                  <p className="font-label-md text-label-md text-on-surface font-medium truncate">{photo.userName}</p>
                  <p className="font-label-md text-label-md text-on-surface-variant">{formatRelativeCopenhagen(photo.createdAt)}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setPreview(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.blobUrl} alt={preview.note ?? "Projektbillede"} className="max-w-[min(48rem,90vw)] max-h-[80vh] rounded-lg" />
          {preview.note && <p className="absolute bottom-8 text-white font-body-md text-body-md">{preview.note}</p>}
        </div>
      )}
    </div>
  );
}
