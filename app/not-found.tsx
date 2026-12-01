import { ButtonLink } from "@/components/button-link";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="text-sm text-muted-foreground">This page doesn&apos;t exist or you don&apos;t have access to it.</p>
      <ButtonLink href="/projects">Back to projects</ButtonLink>
    </main>
  );
}
