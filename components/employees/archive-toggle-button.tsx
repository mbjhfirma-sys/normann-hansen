"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { setCarpenterArchivedAction } from "@/app/(owner)/medarbejdere/actions";

export function ArchiveToggleButton({ employeeId, archived }: { employeeId: number; archived: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setCarpenterArchivedAction(employeeId, !archived);
      if (result.error) {
        showToast(result.error);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <Button type="button" variant="secondary" disabled={isPending} onClick={toggle}>
      {archived ? "Genaktiver" : "Arkiver"}
    </Button>
  );
}
