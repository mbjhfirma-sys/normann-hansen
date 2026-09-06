"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Urgency = "normal" | "urgent";

export function MyMaterialRequestForm({
  projects,
  onRequest,
}: {
  projects: { id: number; name: string }[];
  onRequest: (projectId: number, data: { item: string; quantity: string; urgency?: Urgency; note?: string }) => Promise<unknown>;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? 0);
  const [item, setItem] = useState("");
  const [quantity, setQuantity] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("normal");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (projects.length === 0) {
    return (
      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-4">
        <p className="font-body-md text-body-md text-on-surface-variant">
          Du er ikke tilknyttet noget projekt endnu, så der er intet at anmode materialer til.
        </p>
      </div>
    );
  }

  async function handleSubmit() {
    if (!item.trim() || !quantity.trim() || !projectId) return;
    setSubmitting(true);
    try {
      await onRequest(projectId, { item: item.trim(), quantity: quantity.trim(), urgency, note: note.trim() || undefined });
      setItem("");
      setQuantity("");
      setUrgency("normal");
      setNote("");
      router.refresh();
      showToast("Anmodning sendt");
    } catch {
      showToast("Kunne ikke sende anmodningen", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-4 flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={projectId}
          onChange={(e) => setProjectId(Number(e.target.value))}
          className="bg-surface border border-outline-variant rounded-lg py-2 px-3 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all sm:w-56"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <Input placeholder="Vare (fx 45x195 mm reglar)" value={item} onChange={(e) => setItem(e.target.value)} className="flex-1" />
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <Input placeholder="Mængde (fx 20 stk)" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="sm:w-40" />
        <select
          value={urgency}
          onChange={(e) => setUrgency(e.target.value as Urgency)}
          className="bg-surface border border-outline-variant rounded-lg py-2 px-3 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
        >
          <option value="normal">Normal</option>
          <option value="urgent">Haster</option>
        </select>
        <Input placeholder="Note (valgfri)" value={note} onChange={(e) => setNote(e.target.value)} className="flex-1" />
        <Button type="button" onClick={handleSubmit} disabled={submitting || !item.trim() || !quantity.trim()}>
          Anmod om materiale
        </Button>
      </div>
    </div>
  );
}
