import Link from "next/link";
import type { VariantProps } from "class-variance-authority";
import { Button, buttonVariants } from "@/components/ui/button";

type Props = React.ComponentProps<typeof Link> &
  VariantProps<typeof buttonVariants> & { className?: string };

/** A Next.js <Link> styled as a shadcn Button. */
export function ButtonLink({ variant, size, className, children, ...props }: Props) {
  return (
    <Button nativeButton={false} variant={variant} size={size} className={className} render={<Link {...props} />}>
      {children}
    </Button>
  );
}
