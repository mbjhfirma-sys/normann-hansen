const BUTTON_CLASS =
  "bg-surface-container hover:bg-surface-container-high text-on-surface rounded-xl h-16 font-label-md text-label-md flex flex-col items-center justify-center gap-1 transition-colors";

// Visual only for the pilot: no mockup interaction spec to match, and wiring
// to the real photo/document flows is a reasonable stretch goal, not a
// requirement.
export function QuickActions() {
  return (
    <section className="grid grid-cols-2 gap-3">
      <button type="button" className={BUTTON_CLASS}>
        <span className="material-symbols-outlined text-[20px]">photo_camera</span>
        TAG BILLEDE
      </button>
      <button type="button" className={BUTTON_CLASS}>
        <span className="material-symbols-outlined text-[20px]">edit_note</span>
        SKRIV NOTE
      </button>
    </section>
  );
}
