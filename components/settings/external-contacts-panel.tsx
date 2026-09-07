"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createExternalContactAction, deleteExternalContactAction } from "@/app/(owner)/indstillinger/actions";

interface ExternalContact {
  id: number;
  name: string;
  title: string | null;
  phone: string | null;
}

export function ExternalContactsPanel({ contacts }: { contacts: ExternalContact[] }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const { showToast } = useToast();

  function handleDelete(id: number) {
    startTransition(async () => {
      const result = await deleteExternalContactAction(id);
      if (result.error) showToast(result.error, "error");
      else showToast("Kontakt slettet");
    });
  }

  return (
    <div className="space-y-4">
      <form
        ref={formRef}
        className="bg-surface-container-lowest border border-surface-variant rounded-xl p-4 flex flex-wrap gap-2 items-start"
        action={async (formData) => {
          const result = await createExternalContactAction(formData);
          if (result.error) {
            setError(result.error);
          } else {
            setError(null);
            formRef.current?.reset();
            showToast("Kontakt tilføjet");
          }
        }}
      >
        <Input name="name" placeholder="Navn" required className="flex-1 min-w-[140px]" />
        <Input name="title" placeholder="Titel (fx Ejendomsfunktionær)" className="flex-1 min-w-[180px]" />
        <Input name="phone" type="tel" placeholder="Telefon" className="sm:w-40" />
        <Button type="submit">Tilføj</Button>
      </form>
      {error && <p className="font-body-md text-body-md text-error">{error}</p>}

      {contacts.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen eksterne kontakter endnu.</p>
      ) : (
        <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant">
          {contacts.map((c) => (
            <div key={c.id} className="flex items-center gap-3 p-4">
              <div className="flex-1 min-w-0">
                <p className="font-body-md text-body-md text-on-surface font-medium">{c.name}</p>
                <p className="font-label-md text-label-md text-on-surface-variant">
                  {[c.title, c.phone].filter(Boolean).join(" · ") || "Ingen detaljer"}
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDelete(c.id)}
                aria-label={`Slet ${c.name}`}
                className="p-2 rounded-lg text-error hover:bg-error-container disabled:opacity-50 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
