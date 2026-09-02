import { redirect } from "next/navigation";

export default async function CarpenterProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/mine-projekter/${id}/overblik`);
}
