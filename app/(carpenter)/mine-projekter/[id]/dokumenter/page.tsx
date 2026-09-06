import { requireSession } from "@/lib/data/session";
import { listProjectDocuments } from "@/lib/data/documents";
import { DocumentList } from "@/components/projects/document-list";
import { uploadDocumentAction } from "./actions";

export default async function CarpenterProjectDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireSession();
  const documents = await listProjectDocuments(session, projectId);

  return <DocumentList projectId={projectId} documents={documents} onUpload={uploadDocumentAction} />;
}
