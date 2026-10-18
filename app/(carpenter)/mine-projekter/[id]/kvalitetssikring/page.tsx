import { requireSession } from "@/lib/data/session";
import { listProjectPhotos } from "@/lib/data/photos";
import { listTasks } from "@/lib/data/tasks";
import { listExtraWorkCasesForProject } from "@/lib/data/extra-work";
import { PhotoGallery } from "@/components/projects/photo-gallery";
import { uploadPhotoAction } from "./actions";

export default async function CarpenterProjectPhotosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ taskId?: string; extraWorkCaseId?: string }>;
}) {
  const { id } = await params;
  const projectId = Number(id);
  const { taskId, extraWorkCaseId } = await searchParams;
  const session = await requireSession();

  const [photos, tasks, extraWorkCases] = await Promise.all([
    listProjectPhotos(session, projectId),
    listTasks(session, projectId),
    listExtraWorkCasesForProject(session, projectId),
  ]);

  const defaultTag = taskId ? `task:${taskId}` : extraWorkCaseId ? `extra:${extraWorkCaseId}` : undefined;

  return (
    <PhotoGallery
      projectId={projectId}
      photos={photos}
      tasks={tasks}
      extraWorkCases={extraWorkCases}
      defaultTag={defaultTag}
      onUpload={uploadPhotoAction}
    />
  );
}
