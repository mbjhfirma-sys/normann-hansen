import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

const STATUS_VARIANT: Record<string, "primary" | "neutral"> = {
  planned: "neutral",
  active: "primary",
  completed: "neutral",
};

interface ProjectCardProps {
  project: { id: number; name: string; address: string; status: string; startDate: string | null; endDate: string | null };
  basePath?: string;
}

export function ProjectCard({ project, basePath = "/projekter" }: ProjectCardProps) {
  return (
    <Link href={`${basePath}/${project.id}`}>
      <Card className="p-6 hover:shadow-md transition-shadow">
        <div className="flex justify-between items-start mb-3">
          <h3 className="font-title-lg text-title-lg text-on-surface">{project.name}</h3>
          <Badge variant={STATUS_VARIANT[project.status]}>{STATUS_LABELS[project.status]}</Badge>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant">{project.address}</p>
        {project.startDate && (
          <p className="font-label-md text-label-md text-on-surface-variant mt-3">
            Start: {project.startDate}
            {project.endDate ? ` · Slut: ${project.endDate}` : ""}
          </p>
        )}
      </Card>
    </Link>
  );
}
