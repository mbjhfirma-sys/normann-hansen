import { db } from "./index";
import { users, projects, projectAssignments, scheduleEntries, timeEntries, tasks } from "./schema";
import { hashPassword } from "@/lib/password";

async function main() {
  console.log("Seeding database...");

  await db.delete(timeEntries);
  await db.delete(scheduleEntries);
  await db.delete(tasks);
  await db.delete(projectAssignments);
  await db.delete(projects);
  await db.delete(users);

  const ownerPasswordHash = await hashPassword("Micheal123");
  const carpenterPasswordHash = await hashPassword("carpenter123");

  const [martin] = await db
    .insert(users)
    .values({ name: "Micheal", username: "micheal", email: "martin@normann-hansen.dk", passwordHash: ownerPasswordHash, role: "owner" })
    .returning();

  const carpentersData = [
    { name: "Mads Jensen", username: "mads", email: "mads.jensen@normann-hansen.dk" },
    { name: "Peter Hansen", username: "peter", email: "peter.hansen@normann-hansen.dk" },
    { name: "Jonas Nielsen", username: "jonas", email: "jonas.nielsen@normann-hansen.dk" },
    { name: "Anders Larsen", username: "anders", email: "anders.larsen@normann-hansen.dk" },
    { name: "Thomas Berg", username: "thomas", email: "thomas.berg@normann-hansen.dk" },
    { name: "Lars Moller", username: "lars", email: "lars.moller@normann-hansen.dk" },
  ];

  const carpenters = [];
  for (const c of carpentersData) {
    const [row] = await db
      .insert(users)
      .values({ name: c.name, username: c.username, email: c.email, passwordHash: carpenterPasswordHash, role: "carpenter" })
      .returning();
    carpenters.push(row);
  }
  const [mads, peter, jonas, anders, thomas, lars] = carpenters;

  const [strandvej] = await db
    .insert(projects)
    .values({ name: "Nyt tag", address: "Strandvej 42, 2100 København", status: "active", startDate: "2026-08-24", endDate: "2026-09-04" })
    .returning();
  const [koegevej] = await db
    .insert(projects)
    .values({ name: "Ny terrasse", address: "Køgevej 18, 2100 København", status: "active", startDate: "2026-08-20", endDate: "2026-08-29" })
    .returning();
  const [industrivej] = await db
    .insert(projects)
    .values({ name: "Service", address: "Industrivej 7, 2100 København", status: "planned", startDate: "2026-09-01" })
    .returning();

  await db.insert(projectAssignments).values([
    { projectId: strandvej.id, userId: mads.id },
    { projectId: strandvej.id, userId: jonas.id },
    { projectId: koegevej.id, userId: peter.id },
    { projectId: koegevej.id, userId: anders.id },
    { projectId: industrivej.id, userId: thomas.id },
    { projectId: industrivej.id, userId: lars.id },
  ]);

  const today = new Date().toISOString().slice(0, 10);
  await db.insert(scheduleEntries).values([
    { projectId: strandvej.id, userId: mads.id, date: today, startTime: "07:00", endTime: "15:00" },
    { projectId: strandvej.id, userId: jonas.id, date: today, startTime: "07:00", endTime: "15:00" },
    { projectId: koegevej.id, userId: peter.id, date: today, startTime: "07:00", endTime: "15:00" },
    { projectId: koegevej.id, userId: anders.id, date: today, startTime: "07:00", endTime: "15:00" },
  ]);

  const now = new Date();
  const sevenOhTwo = new Date(now);
  sevenOhTwo.setHours(7, 2, 0, 0);
  const sixFiftyEight = new Date(now);
  sixFiftyEight.setHours(6, 58, 0, 0);
  await db.insert(timeEntries).values([
    { userId: mads.id, projectId: strandvej.id, type: "work", startedAt: sevenOhTwo },
    { userId: peter.id, projectId: koegevej.id, type: "work", startedAt: sixFiftyEight },
  ]);

  const jonasStart = new Date(now);
  jonasStart.setHours(7, 1, 0, 0);
  const jonasBreakStart = new Date(now);
  jonasBreakStart.setHours(10, 0, 0, 0);
  await db.insert(timeEntries).values([
    { userId: jonas.id, projectId: strandvej.id, type: "work", startedAt: jonasStart, endedAt: jonasBreakStart },
    { userId: jonas.id, projectId: strandvej.id, type: "break", startedAt: jonasBreakStart },
  ]);

  await db.insert(tasks).values([
    { projectId: strandvej.id, title: "Demonter eksisterende tag", status: "completed", position: 0 },
    { projectId: strandvej.id, title: "Monter undertag", status: "in_progress", position: 1 },
    { projectId: strandvej.id, title: "Monter afstandslister", status: "not_started", position: 2 },
    { projectId: strandvej.id, title: "Lægt tag", status: "not_started", position: 3 },
    { projectId: strandvej.id, title: "Monter tagsten", status: "not_started", position: 4 },
  ]);

  console.log("Seed complete.");
  console.log("  Owner login:     micheal / Micheal123");
  console.log("  Carpenter login: mads / carpenter123");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
