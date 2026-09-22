import Link from "next/link";

const LINK_CLASS =
  "bg-surface-container hover:bg-surface-container-high text-on-surface rounded-[14px] h-[72px] text-[10px] font-bold tracking-wide flex flex-col items-center justify-center gap-1 transition-colors";

// Each action needs a project to attach the photo/note/request to, so the
// row is scoped to today's active project rather than a global add-anything
// flow. When there's nothing active (not clocked in, nothing scheduled),
// there's nowhere for these to go - the caller omits this section then.
export function QuickActions({ projectId }: { projectId: number }) {
  return (
    <section className="grid grid-cols-3 gap-3">
      <Link href={`/mine-projekter/${projectId}/kvalitetssikring`} className={LINK_CLASS}>
        <span className="material-symbols-outlined text-[20px]">photo_camera</span>
        BILLEDE
      </Link>
      <Link href={`/mine-projekter/${projectId}/noter`} className={LINK_CLASS}>
        <span className="material-symbols-outlined text-[20px]">edit_note</span>
        NOTE
      </Link>
      <Link href={`/mine-projekter/${projectId}/materialer`} className={LINK_CLASS}>
        <span className="material-symbols-outlined text-[20px]">inventory_2</span>
        MATERIALE
      </Link>
    </section>
  );
}
