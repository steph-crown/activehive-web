import type { ReactNode } from "react";

/** Full-page message for errors, missing pages and blocked access. */
export function StatusScreen({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      {description ? (
        <p className="text-muted-foreground max-w-md text-sm text-balance">
          {description}
        </p>
      ) : null}
      {children ? (
        <div className="flex flex-wrap justify-center gap-3">{children}</div>
      ) : null}
    </main>
  );
}
