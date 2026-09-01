import { Card } from "@/components/ui/card";

export function NeedsAttention({ items }: { items: string[] }) {
  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">Kræver opmærksomhed</h3>
      <Card className="divide-y divide-surface-variant">
        {items.map((item, i) => (
          <p key={i} className="p-4 font-body-md text-body-md text-on-surface">
            {item}
          </p>
        ))}
      </Card>
    </section>
  );
}
