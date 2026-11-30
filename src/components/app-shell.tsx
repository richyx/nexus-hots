"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  Database,
  FileSearch,
  Gauge,
  Menu,
  Network,
  ScanSearch,
  Search,
  ShieldCheck,
  Swords,
  UploadCloud,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/", label: "Overview", icon: Gauge },
  { href: "/inspect", label: "Replay inspector", icon: ScanSearch },
  { href: "/submit", label: "Submit evidence", icon: UploadCloud },
  { href: "/evidence", label: "Evidence explorer", icon: FileSearch },
  { href: "/players", label: "Observed players", icon: Users },
  { href: "/matches", label: "Matches", icon: Swords },
  { href: "/methodology", label: "About / methodology", icon: BookOpenText },
];

function Brand() {
  return (
    <Link href="/" className="group flex items-center gap-3" aria-label="Nexus overview">
      <span className="grid size-9 place-items-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300 shadow-[0_0_30px_-10px_rgba(34,211,238,0.8)]">
        <Network className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block font-mono text-[0.68rem] font-semibold tracking-[0.28em] text-cyan-300">
          NEXUS
        </span>
        <span className="block truncate text-xs text-zinc-500">HotS Community Integrity</span>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary navigation" className="space-y-1">
      {navigation.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
              active
                ? "bg-cyan-400/10 text-cyan-100 ring-1 ring-inset ring-cyan-400/15"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
            )}
          >
            <Icon
              className={cn(
                "size-4",
                active ? "text-cyan-300" : "text-zinc-500 group-hover:text-zinc-300",
              )}
              aria-hidden="true"
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ResearchNotice() {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-300">
        <ShieldCheck className="size-4 text-emerald-400" aria-hidden="true" />
        Evidence, not verdicts
      </div>
      <p className="text-xs leading-5 text-zinc-500">
        Records describe observations and contributor hypotheses. Volume never establishes guilt.
      </p>
    </div>
  );
}

export function AppShell({
  children,
  isDemo,
}: {
  children: ReactNode;
  isDemo: boolean;
}) {
  return (
    <div className="min-h-screen bg-[#08090b] text-zinc-100">
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 0%, rgba(34,211,238,.09), transparent 26%), radial-gradient(circle at 100% 35%, rgba(139,92,246,.07), transparent 28%)",
        }}
      />

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/[0.06] bg-[#0b0c0f]/95 px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="px-2">
          <Brand />
        </div>
        <div className="mt-8">
          <NavLinks />
        </div>
        <div className="mt-auto space-y-3">
          <ResearchNotice />
          <div className="flex items-center gap-2 px-2 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-zinc-600">
            <Database className="size-3.5" aria-hidden="true" />
            {isDemo ? "Synthetic demo dataset" : "Private reviewer workspace"}
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-white/[0.06] bg-[#08090b]/85 px-4 backdrop-blur-xl lg:ml-64 lg:px-8">
        <div className="flex items-center gap-3 lg:hidden">
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                  className="text-zinc-300"
                />
              }
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-[19rem] border-white/10 bg-[#0b0c0f]">
              <SheetHeader className="border-b border-white/[0.06] px-5 py-5">
                <SheetTitle>
                  <Brand />
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Navigate the Nexus evidence repository.
                </SheetDescription>
              </SheetHeader>
              <div className="px-3">
                <NavLinks />
              </div>
              <div className="mt-auto px-4 pb-4">
                <ResearchNotice />
              </div>
            </SheetContent>
          </Sheet>
          <Brand />
        </div>

        <div className="hidden items-center gap-2 text-sm text-zinc-500 lg:flex">
          <Search className="size-4" aria-hidden="true" />
          Replay inspection and evidence review
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 font-mono text-[0.65rem] uppercase tracking-wider text-amber-300 sm:inline-flex">
            Research preview
          </span>
          <Link
            href="/inspect"
            className={cn(
              buttonVariants(),
              "bg-cyan-300 text-[#061014] hover:bg-cyan-200",
            )}
          >
            <ScanSearch className="size-4" />
            Inspect replay
          </Link>
        </div>
      </header>

      <main className="relative lg:ml-64">{children}</main>
    </div>
  );
}

