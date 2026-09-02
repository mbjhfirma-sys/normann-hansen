import { requireOwnerSession } from "@/lib/data/session";
import { listProjectDocuments } from "@/lib/data/documents";
import { DocumentList } from "@/components/projects/document-list";
import { uploadDocumentAction } from "./actions";

export default async function ProjectDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const documents = await listProjectDocuments(session, projectId);

  return <DocumentList projectId={projectId} documents={documents} onUpload={uploadDocumentAction} />;
}
