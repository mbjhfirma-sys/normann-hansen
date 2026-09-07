import Link from "next/link";
import { requireSession } from "@/lib/data/session";
import { getContacts } from "@/lib/data/users";
import { Avatar } from "@/components/ui/avatar";

const ROLE_LABEL: Record<string, string> = { owner: "Ejer", carpenter: "Tømrer" };

function telHref(phone: string): string {
  return `tel:${phone.replace(/\s+/g, "")}`;
}

interface Contact {
  id: number;
  name: string;
  role: string;
  phone: string | null;
  avatarUrl: string | null;
}

function ContactCard({ contact, showMessageLink }: { contact: Contact; showMessageLink?: boolean }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar name={contact.name} imageUrl={contact.avatarUrl} size={44} />
        <div className="min-w-0">
          <p className="font-title-lg text-title-lg text-on-surface truncate">{contact.name}</p>
          <p className="font-label-md text-label-md text-on-surface-variant">{ROLE_LABEL[contact.role] ?? contact.role}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 pl-[56px] sm:pl-0 sm:ml-auto">
        {showMessageLink && (
          <Link
            href="/mine-beskeder"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">chat</span>
            Besked
          </Link>
        )}
        {contact.phone ? (
          <a
            href={telHref(contact.phone)}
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
  const contacts = await getContacts(session);

  const owner = contacts.find((c) => c.role === "owner");
  const carpenters = contacts.filter((c) => c.role === "carpenter").sort((a, b) => a.name.localeCompare(b.name, "da"));

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Kontakter</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          {contacts.length} kollega{contacts.length === 1 ? "" : "er"} i firmaet
        </p>
      </div>

      {owner && (
        <div className="space-y-2">
          <h3 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide">Ejer</h3>
          <ContactCard contact={owner} showMessageLink />
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide">Tømrere</h3>
        {carpenters.length === 0 ? (
          <p className="font-body-md text-body-md text-on-surface-variant">Ingen andre tømrere endnu.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {carpenters.map((c) => (
              <ContactCard key={c.id} contact={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
