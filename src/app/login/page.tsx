import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";

import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Reviewer Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: requestedNext } = await searchParams;
  const next =
    requestedNext?.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/";
  return (
    <div className="nexus-grid flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#0d0f13]/95 p-6 shadow-2xl shadow-black/30">
        <span className="grid size-11 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300">
          <LockKeyhole className="size-5" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-zinc-100">
          Reviewer access
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          Sign in with an approved email to access private evidence metadata and review tools.
        </p>
        <div className="mt-6">
          <LoginForm next={next} />
        </div>
      </div>
    </div>
  );
}

