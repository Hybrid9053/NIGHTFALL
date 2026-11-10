import type { Metadata } from "next";
import { Badge, Button, Card, EmptyState, PageHeader, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { colors } from "@/design/tokens";

export const metadata: Metadata = { title: "Design system" };

const typeScale = [
  { label: "Display · 100", className: "text-6xl font-[100] tracking-tight" },
  { label: "Heading · 300", className: "text-4xl font-light tracking-tight" },
  { label: "Title · 500", className: "text-xl font-medium" },
  { label: "Body · 400", className: "text-base" },
  { label: "Caption · 600", className: "text-xs font-semibold uppercase tracking-[0.2em] text-text-soft" },
];

/** Living reference of the NIGHTFALL design system (tokens + components + states). */
export default function DesignPage() {
  return (
    <>
      <PageHeader
        eyebrow={<Badge tone="silver">Reference</Badge>}
        title="Design system"
        description="Pure black, silver and platinum accents, Lato. Every component defines loading, empty, error and disabled states."
      />

      <section className="mb-12" aria-labelledby="colors">
        <SectionHeader id="colors" title="Colour tokens" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Object.entries(colors).map(([name, hex]) => (
            <li key={name} className="overflow-hidden rounded-[var(--radius-sm)] border border-hairline">
              <div className="h-16" style={{ background: hex }} />
              <div className="bg-surface px-3 py-2">
                <p className="text-sm text-platinum">{name}</p>
                <p className="font-mono text-xs text-text-soft">{hex}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-12" aria-labelledby="type">
        <SectionHeader id="type" title="Typography — Lato" />
        <Card className="space-y-5">
          {typeScale.map((s) => (
            <div key={s.label} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-6">
              <span className="w-32 shrink-0 text-xs text-text-soft">{s.label}</span>
              <span className={s.className}>Nightfall</span>
            </div>
          ))}
        </Card>
      </section>

      <section className="mb-12" aria-labelledby="buttons">
        <SectionHeader id="buttons" title="Buttons" />
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
          <Button variant="secondary" icon="plus">
            With icon
          </Button>
        </div>
      </section>

      <section className="mb-12" aria-labelledby="badges">
        <SectionHeader id="badges" title="Badges" />
        <div className="flex flex-wrap gap-3">
          <Badge>Neutral</Badge>
          <Badge tone="silver">Silver</Badge>
          <Badge tone="success">Ready</Badge>
          <Badge tone="danger">Failed</Badge>
        </div>
      </section>

      <section className="mb-12" aria-labelledby="inputs">
        <SectionHeader id="inputs" title="Inputs" />
        <Card className="grid max-w-xl gap-5">
          <label className="grid gap-2 text-sm">
            <span className="text-platinum">Workspace name</span>
            <input
              placeholder="e.g. University"
              className="h-11 rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-4 text-platinum placeholder:text-text-soft/70 focus:border-silver focus:outline-none"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-platinum">With error</span>
            <input
              aria-invalid="true"
              aria-describedby="err-example"
              defaultValue="x"
              className="h-11 rounded-[var(--radius-sm)] border border-danger/60 bg-bg px-4 text-platinum focus:outline-none"
            />
            <span id="err-example" className="text-xs text-danger">
              Name must be at least 2 characters.
            </span>
          </label>
        </Card>
      </section>

      <section className="mb-12 grid gap-6 md:grid-cols-2" aria-label="States">
        <div>
          <SectionHeader title="Loading" />
          <Card className="space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </Card>
        </div>
        <div>
          <SectionHeader title="Error" />
          <Card className="border-danger/30">
            <p className="text-sm text-danger">Something went wrong — ref ABC123</p>
            <p className="mt-2 text-sm text-text-soft">Your data is safe. Try again in a moment.</p>
            <Button className="mt-4" variant="secondary">
              Retry
            </Button>
          </Card>
        </div>
      </section>

      <section aria-labelledby="empty">
        <SectionHeader id="empty" title="Empty state" />
        <EmptyState icon="library" title="No documents yet" body="Upload lecture notes once and ask questions with page citations." />
      </section>
    </>
  );
}
