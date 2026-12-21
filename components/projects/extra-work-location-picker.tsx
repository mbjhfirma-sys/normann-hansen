export type ExtraWorkLocationOptions = {
  topId: number;
  topName: string;
  bloks: { id: number; name: string }[];
};

/**
 * Native select (primary location) + checkboxes (secondary tags, for work
 * that genuinely spans more than one Blok) - plain HTML form semantics, no
 * client state: the select submits whichever option is chosen, the checked
 * boxes submit as repeated tagProjectIds values the server already dedupes
 * against the primary. Used inside both the create dialog (primaryFieldName
 * "projectId") and the move dialog (primaryFieldName "newProjectId").
 */
export function ExtraWorkLocationPicker({
  options,
  primaryFieldName,
  defaultPrimaryProjectId,
  defaultTagProjectIds = [],
}: {
  options: ExtraWorkLocationOptions;
  primaryFieldName: string;
  defaultPrimaryProjectId: number;
  defaultTagProjectIds?: number[];
}) {
  return (
    <div className="space-y-3">
      <div>
        <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Placering</label>
        <select
          name={primaryFieldName}
          defaultValue={defaultPrimaryProjectId}
          className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        >
          <option value={options.topId}>{options.topName} (hele etapen, intet specifikt blok)</option>
          {options.bloks.map((blok) => (
            <option key={blok.id} value={blok.id}>
              {blok.name}
            </option>
          ))}
        </select>
      </div>
      {options.bloks.length > 1 && (
        <div>
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Også relevant for</label>
          <div className="space-y-1">
            {options.bloks.map((blok) => (
              <label key={blok.id} className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
                <input
                  type="checkbox"
                  name="tagProjectIds"
                  value={blok.id}
                  defaultChecked={defaultTagProjectIds.includes(blok.id)}
                />
                {blok.name}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
