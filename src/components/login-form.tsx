"use client";

import { LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ next = "/" }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          shouldCreateUser: false,
        },
      });
      if (error) throw error;
      setMessage("Check your email for a secure sign-in link.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in could not be started.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="rounded-xl border border-cyan-400/15 bg-cyan-400/[0.035] p-4">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-cyan-300" />
          <p className="text-xs leading-5 text-zinc-400">
            Internal evidence views require a reviewer account. Public submitters do not need to
            sign in.
          </p>
        </div>
      </div>
      <div>
        <Label htmlFor="email">Reviewer email</Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          autoComplete="email"
          placeholder="reviewer@example.org"
          className="mt-2 h-10 border-white/10 bg-white/[0.035]"
        />
      </div>
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="w-full bg-cyan-300 text-[#061014] hover:bg-cyan-200"
      >
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Mail className="size-4" />}
        Send secure sign-in link
      </Button>
      {message ? (
        <p className="text-center text-xs leading-5 text-zinc-400" aria-live="polite">
          {message}
        </p>
      ) : null}
    </form>
  );
}

