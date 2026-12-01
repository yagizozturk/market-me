import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { LoginForm } from "@/app/login/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 bg-muted/40 p-6">
      <Logo className="text-lg" />
      <LoginForm authError={error === "auth"} />
      <p className="max-w-sm text-center text-xs text-muted-foreground">
        Enter the numbers you already have in GA4, Search Console and Semrush. Get a clear answer to “what should I do
        this week?”
      </p>
    </main>
  );
}
