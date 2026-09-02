import { requireOwnerSession } from "@/lib/data/session";
import { listProjectPhotos } from "@/lib/data/photos";
import { PhotoGallery } from "@/components/projects/photo-gallery";
import { uploadPhotoAction } from "./actions";

export default async function ProjectPhotosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const photos = await listProjectPhotos(session, projectId);

  return <PhotoGallery projectId={projectId} photos={photos} onUpload={uploadPhotoAction} />;
}
