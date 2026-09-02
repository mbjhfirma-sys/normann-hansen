"use client";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface Document {
  id: number;
  blobUrl: string;
  filename: string;
}

export function DocumentList({
  projectId,
  documents,
  onUpload,
}: {
  projectId: number;
  documents: Document[];
  onUpload?: (projectId: number, formData: FormData) => Promise<void>;
}) {
  const { showToast } = useToast();

  return (
    <div className="space-y-gutter">
      {onUpload && (
        <form
          className="flex flex-wrap gap-2 items-center bg-surface-container-lowest border border-surface-variant rounded-xl p-4"
          action={async (formData) => {
            try {
              await onUpload(projectId, formData);
              showToast("Dokument uploadet");
            } catch {
              showToast("Kunne ikke uploade dokumentet", "error");
            }
          }}
        >
          <input type="file" name="file" required className="font-body-md text-body-md" />
          <Button type="submit">Upload</Button>
        </form>
      )}

      {documents.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen dokumenter endnu.</p>
      ) : (
        <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant">
          {documents.map((doc) => (
            <a
              key={doc.id}
              href={doc.blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-on-surface-variant">description</span>
              <span className="font-body-md text-body-md text-on-surface">{doc.filename}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
