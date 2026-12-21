import { buttonClasses } from "@side-bits/ui";

/**
 * The project page only points the way: the event itself runs at /santa, a full-screen
 * desktop app with its own login and API (see apps/santa-api).
 */
export function SecretSantaApp() {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-border bg-surface p-6">
      <p className="text-lg font-semibold">
        The Christmas village is open for this year&apos;s team event.
      </p>
      <p className="text-text-muted">
        It needs a login from HR and works on a laptop or desktop. Phones get a friendly reminder to
        switch screens.
      </p>
      <a href="/santa" className={buttonClasses()}>
        Enter the Christmas village
      </a>
    </div>
  );
}
