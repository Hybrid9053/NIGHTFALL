import { redirect } from "next/navigation";

/** M2 address kept working: /tasks/:id → /activities/:id */
export default async function TaskRedirect({ params }: PageProps<"/tasks/[id]">) {
  const { id } = await params;
  redirect(`/activities/${encodeURIComponent(id)}`);
}
