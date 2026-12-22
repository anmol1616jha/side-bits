"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  EVENT_STATES,
  STATE_LABELS,
  TIMELINE_FIELDS,
  TIMELINE_LABELS,
  formatEventTime,
  isoToZonedInput,
  zonedInputToIso,
  type AddParticipantsResponse,
  type AdminOverview,
  type AdminParticipantRow,
  type AuditEntry,
  type EventInfo,
  type EventSettingsUpdate,
  type EventState,
  type IssuedCredential,
} from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Avatar } from "../components/avatar";
import { ApiError, api, send } from "../lib/api";
import { useSession } from "../lib/session";
import { DrawAndGifts } from "./admin-gifts";

const TABS = ["People", "Add people", "Draw & gifts", "Event settings", "Activity"] as const;
type Tab = (typeof TABS)[number];

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

export function AdminPage() {
  return (
    <AppShell admin>
      <AdminDesk />
    </AppShell>
  );
}

function AdminDesk() {
  const { event } = useSession();
  const [tab, setTab] = useState<Tab>("People");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [rows, setRows] = useState<AdminParticipantRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      Promise.all([
        api<AdminOverview>("/api/admin/overview"),
        api<AdminParticipantRow[]>("/api/admin/participants"),
      ]).then(
        ([o, r]) => {
          setOverview(o);
          setRows(r);
        },
        (err: unknown) => setError(message(err, "Couldn't load North Pole Control.")),
      ),
    [],
  );

  useEffect(() => {
    reload().catch(() => undefined);
  }, [reload]);

  return (
    <div className="pt-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">
            North Pole Control
          </h1>
          <p className="mt-1 text-(--santa-ice)/85">
            Run the Christmas village: people, passwords and the timeline.
          </p>
        </div>
        {overview && (
          <dl className="flex gap-3">
            <Stat label="In the exchange" value={overview.participants} />
            <Stat
              label="Profiles done"
              value={`${overview.profilesComplete}/${overview.participants}`}
            />
            <Stat label="Never logged in" value={overview.neverLoggedIn} />
            <Stat label="Switched off" value={overview.inactive} />
          </dl>
        )}
      </div>

      <div role="tablist" aria-label="North Pole Control sections" className="mt-6 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-5 py-2 text-sm font-bold ${
              tab === t
                ? "bg-(--santa-gold) text-(--santa-night)"
                : "bg-[#fff]/10 text-(--santa-ice) hover:bg-[#fff]/15"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-4">
        {error && (
          <p role="alert" className="santa-card mb-4 p-4 font-semibold">
            {error}
          </p>
        )}
        {tab === "People" && <PeopleTable rows={rows} onChanged={reload} />}
        {tab === "Add people" && <AddPeople onAdded={reload} />}
        {tab === "Event settings" && <EventSettingsForm />}
        {tab === "Draw & gifts" && (
          <DrawAndGifts
            timeZone={event?.settings.timezone ?? "Asia/Kolkata"}
            inExchange={overview?.participants ?? 0}
          />
        )}
        {tab === "Activity" && <Activity />}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="santa-card-dark min-w-32 px-4 py-2 text-center">
      <dd className="santa-display text-2xl font-semibold text-(--santa-gold)">{value}</dd>
      <dt className="text-xs text-(--santa-ice)/85">{label}</dt>
    </div>
  );
}

function CredentialList({
  credentials,
  onDismiss,
}: {
  credentials: IssuedCredential[];
  onDismiss: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = credentials
    .map((c) => `${c.displayName || c.email}\t${c.email}\t${c.password}`)
    .join("\n");
  const csv =
    "name,email,password\n" +
    credentials
      .map((c) =>
        [c.displayName, c.email, c.password].map((v) => `"${v.replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");

  return (
    <div className="rounded-2xl border-2 border-(--santa-red) bg-[#fff] p-5">
      <p className="font-bold text-(--santa-cranberry)">
        Copy these passwords now. For safety, they won&apos;t be shown again.
      </p>
      <table className="mt-3 w-full text-left text-sm">
        <thead>
          <tr className="santa-muted">
            <th className="py-1">Name</th>
            <th>Email</th>
            <th>Password</th>
          </tr>
        </thead>
        <tbody>
          {credentials.map((c) => (
            <tr key={c.email} className="border-t border-[#000]/5">
              <td className="py-1.5">{c.displayName || "—"}</td>
              <td>{c.email}</td>
              <td className="font-mono font-semibold">{c.password}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          className="santa-btn santa-btn-primary santa-btn-small"
          onClick={() => {
            void navigator.clipboard.writeText(text).then(() => setCopied(true));
          }}
        >
          {copied ? "Copied!" : "Copy all"}
        </button>
        <button
          type="button"
          className="santa-btn santa-btn-quiet santa-btn-small"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = "secret-santa-logins.csv";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download CSV
        </button>
        <button
          type="button"
          className="santa-btn santa-btn-quiet santa-btn-small ml-auto"
          onClick={onDismiss}
        >
          I&apos;ve saved them
        </button>
      </div>
    </div>
  );
}

function PeopleTable({
  rows,
  onChanged,
}: {
  rows: AdminParticipantRow[] | null;
  onChanged: () => Promise<void>;
}) {
  const { me } = useSession();
  const [issued, setIssued] = useState<IssuedCredential[] | null>(null);
  const [confirmReset, setConfirmReset] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  async function update(row: AdminParticipantRow, patch: Partial<AdminParticipantRow>) {
    setBusy(row.id);
    setError(null);
    try {
      await api(`/api/admin/participants/${row.id}`, send("PATCH", patch));
      await onChanged();
    } catch (err) {
      setError(message(err, "Couldn't update that person."));
    } finally {
      setBusy(null);
    }
  }

  async function reset(row: AdminParticipantRow) {
    setBusy(row.id);
    setError(null);
    try {
      setIssued([
        await api<IssuedCredential>(
          `/api/admin/participants/${row.id}/reset-password`,
          send("POST"),
        ),
      ]);
    } catch (err) {
      setError(message(err, "Couldn't reset that password."));
    } finally {
      setBusy(null);
      setConfirmReset(null);
    }
  }

  if (!rows)
    return (
      <p role="status" className="text-(--santa-ice)">
        Loading people…
      </p>
    );
  const q = filter.trim().toLowerCase();
  const shown = rows.filter(
    (r) => !q || r.email.includes(q) || r.displayName.toLowerCase().includes(q),
  );

  return (
    <section className="santa-card p-5">
      {issued && (
        <div className="mb-4">
          <CredentialList credentials={issued} onDismiss={() => setIssued(null)} />
        </div>
      )}
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="santa-muted text-sm">
          {rows.length} accounts. Profile details stay with each person; you see status only.
        </p>
        <input
          type="search"
          aria-label="Filter people"
          placeholder="Filter by name or email"
          className="santa-field max-w-xs"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm font-semibold text-(--santa-cranberry)">
          {error}
        </p>
      )}
      <div className="max-h-[60vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-(--santa-cream)">
            <tr className="santa-muted">
              <th className="py-2">Person</th>
              <th>Profile</th>
              <th>Last login</th>
              <th>Role</th>
              <th>In exchange</th>
              <th>Account</th>
              <th className="text-right">Password</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const self = row.id === me?.id;
              const disabled = busy === row.id;
              return (
                <tr
                  key={row.id}
                  className={`border-t border-[#000]/5 ${row.active ? "" : "opacity-55"}`}
                >
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <Avatar id={row.avatarId} size={32} />
                      <div>
                        <p className="font-semibold">{row.displayName || "—"}</p>
                        <p className="santa-muted text-xs">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {row.profileComplete ? (
                      <span className="rounded-full bg-(--santa-evergreen) px-2 py-0.5 text-xs font-bold text-[#fff]">
                        Complete
                      </span>
                    ) : (
                      <span className="santa-muted text-xs">
                        {row.photoCount} photo{row.photoCount === 1 ? "" : "s"}, not done
                      </span>
                    )}
                  </td>
                  <td className="text-xs">
                    {row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : "Never"}
                  </td>
                  <td>
                    <select
                      aria-label={`Role for ${row.email}`}
                      value={row.role}
                      disabled={disabled || self}
                      onChange={(e) =>
                        void update(row, { role: e.target.value as AdminParticipantRow["role"] })
                      }
                      className="rounded-lg border border-[#000]/15 bg-[#fff] px-2 py-1"
                    >
                      <option value="participant">Participant</option>
                      <option value="admin">HR admin</option>
                    </select>
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${row.email} is in the gift exchange`}
                      checked={row.participates}
                      disabled={disabled}
                      onChange={(e) => void update(row, { participates: e.target.checked })}
                      className="size-4 accent-(--santa-red)"
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={disabled || self}
                      onClick={() => void update(row, { active: !row.active })}
                      className="text-xs font-semibold text-(--santa-berry) underline disabled:no-underline disabled:opacity-50"
                    >
                      {row.active ? "Switch off" : "Switch on"}
                    </button>
                  </td>
                  <td className="text-right">
                    {confirmReset === row.id ? (
                      <span className="inline-flex gap-2">
                        <button
                          type="button"
                          className="santa-btn santa-btn-primary santa-btn-small"
                          disabled={disabled}
                          onClick={() => void reset(row)}
                        >
                          Reset now
                        </button>
                        <button
                          type="button"
                          className="text-xs underline"
                          onClick={() => setConfirmReset(null)}
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="santa-btn santa-btn-quiet santa-btn-small"
                        onClick={() => setConfirmReset(row.id)}
                      >
                        Reset
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** "email" or "email, name" or "name <email>" per line; also accepts a pasted CSV with a header. */
function parseEntries(text: string): {
  entries: { email: string; displayName?: string }[];
  bad: string[];
} {
  const entries: { email: string; displayName?: string }[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^name\s*,\s*email|^email\s*,/i.test(line)) continue;
    const email = /[^\s,;<>"]+@[^\s,;<>"]+\.[^\s,;<>"]+/.exec(line)?.[0];
    if (!email) {
      bad.push(line);
      continue;
    }
    const name = line
      .replace(email, "")
      .replace(/[<>",;\t]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    entries.push({
      email: email.toLowerCase(),
      ...(name ? { displayName: name.slice(0, 40) } : {}),
    });
  }
  return { entries, bad };
}

function AddPeople({ onAdded }: { onAdded: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AddParticipantsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const parsed = parseEntries(text);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (parsed.entries.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api<AddParticipantsResponse>(
        "/api/admin/participants",
        send("POST", { entries: parsed.entries }),
      );
      setResult(res);
      setText("");
      await onAdded();
    } catch (err) {
      setError(message(err, "Couldn't add those people."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6">
      <form onSubmit={submit} className="santa-card space-y-3 p-6">
        <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">
          Add to the allowlist
        </h2>
        <p className="santa-muted text-sm">
          One person per line: <code>email</code>, <code>email, Name</code> or{" "}
          <code>Name &lt;email&gt;</code>. You can paste straight from a spreadsheet. Each new
          person gets a password to share with them privately.
        </p>
        <label htmlFor="entries" className="sr-only">
          People to add
        </label>
        <textarea
          id="entries"
          rows={12}
          className="santa-field font-mono text-sm"
          placeholder={"asha.rao@company.com, Asha Rao\nben@company.com"}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="santa-muted text-sm">
          {parsed.entries.length} ready
          {parsed.bad.length > 0 &&
            `, ${parsed.bad.length} line(s) without an email will be ignored`}
        </p>
        {error && (
          <p role="alert" className="text-sm font-semibold text-(--santa-cranberry)">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="santa-btn santa-btn-primary"
          disabled={busy || parsed.entries.length === 0}
        >
          {busy
            ? "Adding…"
            : `Add ${parsed.entries.length || ""} ${parsed.entries.length === 1 ? "person" : "people"}`}
        </button>
      </form>
      <div className="space-y-4">
        {result ? (
          <>
            {result.created.length > 0 && (
              <CredentialList credentials={result.created} onDismiss={() => setResult(null)} />
            )}
            {result.skipped.length > 0 && (
              <div className="santa-card p-5 text-sm">
                <p className="font-bold">Skipped</p>
                <ul className="mt-2 space-y-1">
                  {result.skipped.map((s) => (
                    <li key={s.email + s.reason}>
                      {s.email}: <span className="santa-muted">{s.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <div className="santa-card-dark p-6 text-(--santa-ice)">
            <p className="santa-display text-lg font-semibold text-(--santa-gold)">
              How passwords work
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>
                Passwords are shown once, right after you add someone. Copy or download them then.
              </li>
              <li>Share each one privately (chat or email to that person only).</li>
              <li>
                Lost a password? Use &ldquo;Reset&rdquo; in the People tab to issue a new one.
              </li>
              <li>People can change their own password from their account page.</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

const SETTING_FIELDS = [...TIMELINE_FIELDS, "mainGiftCutoffAt"] as const;
const SETTING_LABELS: Record<(typeof SETTING_FIELDS)[number], string> = {
  ...TIMELINE_LABELS,
  mainGiftCutoffAt: "Main gift deadline",
};

function EventSettingsForm() {
  const { refreshEvent } = useSession();
  const [info, setInfo] = useState<EventInfo | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("");
  const [limit, setLimit] = useState(400);
  const [allowExtra, setAllowExtra] = useState(true);
  const [override, setOverride] = useState<EventState | "">("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback((next: EventInfo) => {
    const s = next.settings;
    setInfo(next);
    setName(s.eventName);
    setTimezone(s.timezone);
    setLimit(s.messageCharacterLimit);
    setAllowExtra(s.allowAdditionalGifts);
    setOverride(s.stateOverride ?? "");
    setDraft(Object.fromEntries(SETTING_FIELDS.map((f) => [f, isoToZonedInput(s[f], s.timezone)])));
  }, []);

  useEffect(() => {
    api<EventInfo>("/api/admin/event")
      .then(load)
      .catch((err) => setStatus({ ok: false, text: message(err, "Couldn't load settings.") }));
  }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!info) return;
    setBusy(true);
    setStatus(null);
    try {
      const update: EventSettingsUpdate = {
        eventName: name,
        timezone,
        messageCharacterLimit: limit,
        allowAdditionalGifts: allowExtra,
        stateOverride: override || null,
      };
      for (const field of SETTING_FIELDS)
        update[field] = zonedInputToIso(draft[field] ?? "", timezone);
      const next = await api<EventInfo>("/api/admin/event", send("PUT", update));
      load(next);
      await refreshEvent();
      setStatus({ ok: true, text: `Saved. The event is now in "${STATE_LABELS[next.state]}".` });
    } catch (err) {
      setStatus({
        ok: false,
        text: err instanceof Error ? message(err, err.message) : "Couldn't save.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (!info)
    return (
      <p role="status" className="text-(--santa-ice)">
        {status?.text ?? "Loading settings…"}
      </p>
    );

  return (
    <form onSubmit={save} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-6">
      <section className="santa-card p-6">
        <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">Timeline</h2>
        <p className="santa-muted text-sm">
          Times are in {timezone}. Each step must come after the one before.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
          {SETTING_FIELDS.map((field) => (
            <div key={field}>
              <label htmlFor={field} className="santa-label">
                {SETTING_LABELS[field]}
              </label>
              <input
                id={field}
                type="datetime-local"
                className="santa-field"
                value={draft[field] ?? ""}
                onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                required
              />
            </div>
          ))}
        </div>
      </section>
      <section className="santa-card space-y-4 p-6">
        <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">Event</h2>
        <p className="text-sm">
          Right now: <strong>{STATE_LABELS[info.state]}</strong>
          <span className="santa-muted">
            {" "}
            · server time {formatEventTime(info.serverTime, info.settings.timezone)}
          </span>
        </p>
        <div>
          <label htmlFor="eventName" className="santa-label">
            Event name
          </label>
          <input
            id="eventName"
            className="santa-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="timezone" className="santa-label">
            Time zone
          </label>
          <input
            id="timezone"
            className="santa-field"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          />
          <p className="santa-muted mt-1 text-xs">
            For example Asia/Kolkata. Times above are read in this zone.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="limit" className="santa-label">
              Gift message limit
            </label>
            <input
              id="limit"
              type="number"
              min={50}
              max={2000}
              className="santa-field"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            />
          </div>
          <label className="mt-7 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={allowExtra}
              onChange={(e) => setAllowExtra(e.target.checked)}
              className="size-4 accent-(--santa-red)"
            />
            Allow additional gifts
          </label>
        </div>
        <div>
          <label htmlFor="override" className="santa-label">
            Pin the phase by hand
          </label>
          <select
            id="override"
            className="santa-field"
            value={override}
            onChange={(e) => setOverride(e.target.value as EventState | "")}
          >
            <option value="">Follow the timeline (recommended)</option>
            {EVENT_STATES.map((s) => (
              <option key={s} value={s}>
                {STATE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        {status && (
          <p
            role={status.ok ? "status" : "alert"}
            className={`text-sm font-semibold ${status.ok ? "text-(--santa-berry)" : "text-(--santa-cranberry)"}`}
          >
            {status.text}
          </p>
        )}
        <button type="submit" className="santa-btn santa-btn-primary w-full" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
      </section>
    </form>
  );
}

function Activity() {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<AuditEntry[]>("/api/admin/audit")
      .then(setEntries)
      .catch((err) => setError(message(err, "Couldn't load activity.")));
  }, []);
  if (error)
    return (
      <p role="alert" className="santa-card p-5">
        {error}
      </p>
    );
  if (!entries)
    return (
      <p role="status" className="text-(--santa-ice)">
        Loading activity…
      </p>
    );
  return (
    <section className="santa-card max-h-[65vh] overflow-auto p-5">
      {entries.length === 0 ? (
        <p className="santa-muted">Nothing yet.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="santa-muted">
            <tr>
              <th className="py-1">When</th>
              <th>Who</th>
              <th>What</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-t border-[#000]/5">
                <td className="py-1.5 whitespace-nowrap">
                  {new Date(e.createdAt).toLocaleString()}
                </td>
                <td>{e.actorName}</td>
                <td className="font-mono text-xs">{e.action}</td>
                <td className="santa-muted max-w-md truncate">{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
