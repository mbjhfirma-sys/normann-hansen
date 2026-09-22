import { requireSession } from "@/lib/data/session";
import { listProjectPhotos } from "@/lib/data/photos";
import { PhotoGallery } from "@/components/projects/photo-gallery";
import { uploadPhotoAction } from "./actions";

export default async function CarpenterProjectPhotosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireSession();
  const photos = await listProjectPhotos(session, projectId);

  return <PhotoGallery projectId={projectId} photos={photos} onUpload={uploadPhotoAction} />;
}
