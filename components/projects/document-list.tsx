"use client";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { StatCard } from "@/components/projects/stat-card";
import { formatRelativeCopenhagen } from "@/lib/time";

interface Document {
  id: number;
  blobUrl: string;
  filename: string;
  createdAt: Date;
  userName: string;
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
  const contributorCount = new Set(documents.map((d) => d.userName)).size;

  return (
    <div className="space-y-gutter">
      {documents.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard icon="description" label="Dokumenter i alt" value={documents.length} />
          <StatCard
            icon="schedule"
            label="Seneste upload"
            value={formatRelativeCopenhagen(documents[0].createdAt)}
            sublabel={documents[0].userName}
          />
          <StatCard icon="group" label="Bidragydere" value={contributorCount} />
        </div>
      )}

      {onUpload && (
        <form
          className="flex flex-wrap gap-2 items-center bg-surface-container-lowest border border-surface-variant rounded-xl p-4"
          action={async (formData) => {
            try {
              await onUpload(projectId, formData);
            } catch {
              showToast("Kunne ikke uploade dokumentet", "error");
              return;
            }
            showToast("Dokument uploadet");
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
              <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">description</span>
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-body-md text-body-md text-on-surface block truncate">{doc.filename}</span>
                <span className="font-label-md text-label-md text-on-surface-variant">
                  {doc.userName} &middot; {formatRelativeCopenhagen(doc.createdAt)}
                </span>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
