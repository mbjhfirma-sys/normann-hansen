"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface Photo {
  id: number;
  blobUrl: string;
  note: string | null;
}

export function PhotoGallery({
  projectId,
  photos,
  onUpload,
}: {
  projectId: number;
  photos: Photo[];
  onUpload: (projectId: number, formData: FormData) => Promise<void>;
}) {
  const [preview, setPreview] = useState<Photo | null>(null);
  const { showToast } = useToast();

  return (
    <div className="space-y-gutter">
      <form
        className="flex flex-wrap gap-2 items-center bg-surface-container-lowest border border-surface-variant rounded-xl p-4"
        action={async (formData) => {
          try {
            await onUpload(projectId, formData);
            showToast("Billede uploadet");
          } catch {
            showToast("Kunne ikke uploade billedet", "error");
          }
        }}
      >
        <input type="file" name="file" accept="image/*" required className="font-body-md text-body-md" />
        <Input name="note" placeholder="Note (valgfri)" className="flex-1 min-w-[160px]" />
        <Button type="submit">Upload</Button>
      </form>

      {photos.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen billeder endnu.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-gutter">
          {photos.map((photo) => (
            <button
              key={photo.id}
              onClick={() => setPreview(photo)}
              className="aspect-square overflow-hidden rounded-lg border border-surface-variant"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.blobUrl} alt={photo.note ?? "Projektbillede"} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setPreview(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.blobUrl} alt={preview.note ?? "Projektbillede"} className="max-w-3xl max-h-[80vh] rounded-lg" />
          {preview.note && <p className="absolute bottom-8 text-white font-body-md text-body-md">{preview.note}</p>}
        </div>
      )}
    </div>
  );
}
