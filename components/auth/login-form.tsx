"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ClientApiError, fetchJson } from "@/lib/api/fetcher";

interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: "PASSENGER" | "DRIVER" | "ADMIN";
  driverId: string | null;
  busId: string | null;
}

const DEMO_ACCOUNTS = [
  { label: "Administrator", email: "admin@demo.tj", password: "DemoAdmin123" },
  { label: "Pengemudi", email: "driver@demo.tj", password: "DemoDriver123" },
  { label: "Penumpang", email: "passenger@demo.tj", password: "DemoPassenger123" },
];

function homeForRole(role: SessionUser["role"]) {
  if (role === "ADMIN") return "/admin";
  if (role === "DRIVER") return "/driver";
  return "/";
}

/** Email/password sign-in form; demo accounts are clearly labelled. */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const envelope = await fetchJson<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const next = searchParams.get("next");
      const target = next && next.startsWith("/") ? next : homeForRole(envelope.data.user.role);

      await queryClient.invalidateQueries();
      toast.success(`Selamat datang, ${envelope.data.user.name}`);
      router.replace(target);
      router.refresh();
    } catch (caught) {
      const message =
        caught instanceof ClientApiError
          ? caught.message
          : "Tidak dapat masuk. Periksa kembali kredensial Anda.";
      setError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="space-y-5 p-6">
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@contoh.id"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Kata sandi</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
            Masuk
          </Button>
        </form>

        <div className="space-y-2 rounded-xl border border-dashed border-border bg-muted/40 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Akun demonstrasi
          </p>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.email} className="flex items-center justify-between gap-2">
                <span>
                  {account.label} · <span className="font-mono">{account.email}</span>
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded-md border border-border px-1.5 py-0.5 text-[11px] hover:bg-background"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                >
                  isi
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Data armada, pengemudi, dan insiden pada aplikasi ini adalah catatan
            demonstrasi, bukan data operasional TransJakarta yang sebenarnya.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}