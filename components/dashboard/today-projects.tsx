import { Card } from "@/components/ui/card";

interface TodayProjectsProps {
  projects: { id: number; name: string; address: string; employees: string[]; startTime: string; endTime: string }[];
}

export function TodayProjects({ projects }: TodayProjectsProps) {
  return (
    <section>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">Dagens projekter</h3>
      {projects.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen projekter planlagt i dag.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
          {projects.map((project) => (
            <Card key={project.id} className="p-6">
              <h4 className="font-headline-md text-headline-md text-on-surface">{project.name}</h4>
              <p className="font-body-md text-body-md text-on-surface-variant mb-3">{project.address}</p>
              <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1">
                {project.employees.length} medarbejdere
              </p>
              <p className="font-body-md text-body-md text-on-surface mb-2">{project.employees.join(", ")}</p>
              <p className="font-label-md text-label-md text-on-surface-variant">
                {project.startTime} – {project.endTime}
              </p>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
