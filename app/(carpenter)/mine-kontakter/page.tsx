import { requireSession } from "@/lib/data/session";
import { listExternalContacts } from "@/lib/data/external-contacts";
import { Avatar } from "@/components/ui/avatar";

function telHref(phone: string): string {
  return `tel:${phone.replace(/\s+/g, "")}`;
}

function ContactCard({ name, subtitle, phone }: { name: string; subtitle: string; phone: string | null }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar name={name} size={44} />
        <div className="min-w-0">
          <p className="font-title-lg text-title-lg text-on-surface truncate">{name}</p>
          <p className="font-label-md text-label-md text-on-surface-variant">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 pl-[56px] sm:pl-0 sm:ml-auto">
        {phone ? (
          <a
            href={telHref(phone)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-container text-on-primary-container font-label-md text-label-md font-semibold hover:opacity-90 transition-opacity"
          >
            <span className="material-symbols-outlined text-[16px]">call</span>
            Ring
          </a>
        ) : (
          <span className="font-label-md text-label-md text-on-surface-variant">Intet nummer</span>
        )}
      </div>
    </div>
  );
}

export default async function ContactsPage() {
  const session = await requireSession();
  const contacts = await listExternalContacts(session);

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Kontakter</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          Folk og firmaer virksomheden samarbejder med
        </p>
      </div>

      {contacts.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen kontakter endnu.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {contacts.map((c) => (
            <ContactCard key={c.id} name={c.name} subtitle={c.title ?? "Kontakt"} phone={c.phone} />
          ))}
        </div>
      )}
    </div>
  );
}
