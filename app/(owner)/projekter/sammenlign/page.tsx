import { requireOwnerSession } from "@/lib/data/session";
import { listAllProjectNodesForComparison } from "@/lib/data/projects";
import { HoursComparisonView } from "@/components/projects/hours-comparison-view";

export default async function CompareProjectsPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const session = await requireOwnerSession();
  const { ids } = await searchParams;
  const nodes = await listAllProjectNodesForComparison(session);
  const preselectedIds = ids
    ? ids
        .split(",")
        .map(Number)
        .filter((n) => !Number.isNaN(n))
    : [];

  return (
    <div className="space-y-gutter">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-on-surface">Sammenlign projekter</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Se faktisk forbrugte timer på tværs af tidligere projekter og blokke - til at vurdere hvor mange timer lignende
          arbejde plejer at tage.
        </p>
      </div>
      <HoursComparisonView nodes={nodes} preselectedIds={preselectedIds} />
    </div>
  );
}
