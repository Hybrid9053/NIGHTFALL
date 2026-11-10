import { redirect } from "next/navigation";

/** M2 address kept working: Tasks became Activities in M3. */
export default async function TasksRedirect({ searchParams }: PageProps<"/tasks">) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
  redirect(q.size ? `/activities?${q}` : "/activities");
}
