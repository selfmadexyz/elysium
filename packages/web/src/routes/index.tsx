import { Button } from '@frontend/components/ui/button';
import { seo } from '@frontend/lib/seo';
import { Layers, Lightning, Rocket, ShieldCheck } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { createFileRoute, Link } from '@tanstack/react-router';

const metadata = seo({
  title: 'Elysium — Ship typed Bun applications',
  description: 'TanStack Start, Elysia, Better Auth, Drizzle, and PostgreSQL in one production-minded starter.',
});

export const Route = createFileRoute('/')({
  ssr: true,
  head: () => ({
    meta: metadata.meta,
    links: [{ rel: 'canonical', href: metadata.canonical }],
  }),
  component: Index,
});

function Index() {
  return (
    <main id="main-content">
      <section className="relative flex min-h-screen items-center justify-center overflow-hidden py-32">
        <div className="absolute inset-0 -z-10 flex items-center justify-center">
          <div className="relative size-[800px] md:size-[1200px]">
            <div className="absolute inset-0 rounded-full border border-border/50" />
            <div className="absolute inset-8 rounded-full border border-border/30" />
            <div className="absolute inset-16 rounded-full border border-border/20" />
          </div>
        </div>

        <div className="relative z-10 container">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-primary" />
              </span>
              Bun-first. Typed end to end.
            </div>

            <h1 className="mb-6 text-4xl font-semibold tracking-tight text-balance md:text-6xl lg:text-7xl">
              Ship typed Bun apps
              <br />
              <span className="text-primary">without rebuilding the plumbing</span>
            </h1>

            <p className="mb-10 text-lg text-muted-foreground md:text-xl">
              Elysium connects TanStack Start, Elysia, Better Auth, Drizzle, and PostgreSQL in one focused starter.
            </p>

            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button size="lg" render={<Link to="/get-started" />} nativeButton={false}>
                Get Started
              </Button>
              <Button
                size="lg"
                variant="outline"
                render={
                  <a
                    aria-label="View on GitHub"
                    href="https://github.com/selfmadexyz/elysium"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                nativeButton={false}
              >
                View on GitHub
              </Button>
            </div>

            <div className="mt-16 grid grid-cols-2 gap-6 text-left md:grid-cols-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={Lightning} className="size-5 text-primary" />
                  <div className="text-sm font-medium">One Bun server</div>
                </div>
                <div className="text-xs text-muted-foreground">SSR and API, same origin</div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={ShieldCheck} className="size-5 text-primary" />
                  <div className="text-sm font-medium">Typed contracts</div>
                </div>
                <div className="text-xs text-muted-foreground">Database to React</div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={Layers} className="size-5 text-primary" />
                  <div className="text-sm font-medium">Secure auth</div>
                </div>
                <div className="text-xs text-muted-foreground">Server-side sessions</div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={Rocket} className="size-5 text-primary" />
                  <div className="text-sm font-medium">Explicit choices</div>
                </div>
                <div className="text-xs text-muted-foreground">Documented tradeoffs</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
