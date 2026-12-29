"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { IconBell, IconLoader2, IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import { cn, fetchApi } from "@/lib/utils";

const TYPES = [
  { key: "BIRTHDAY", label: "Birthday", href: "/subcategory/birthday" },
  { key: "ANNIVERSARY", label: "Anniversary", href: "/subcategory/anniversary" },
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
// The same list is in server/utils/reminders.js
const DAYS_BEFORE = [[1, "1 day before"], [3, "3 days before"], [7, "1 week before"], [14, "2 weeks before"]];
const EMPTY = { name: "", type: "BIRTHDAY", day: "", month: "", daysBefore: 3 };

const LABEL = "block text-[14px] text-noir";
const FIELD = "mt-2 block h-12 w-full rounded-xl border border-stone/50 bg-white px-4 text-[16px] text-noir placeholder:text-stone focus:border-bloom-dark focus:outline-none focus:ring-2 focus:ring-bloom/40";
const SMALL = "flex h-10 items-center rounded-full border border-line px-4 text-[14px] text-noir hover:border-bloom-dark disabled:opacity-60";

const send = (path, method, body) => fetchApi(`/users/reminders${path}`, { method, credentials: "include", ...(body && { body: JSON.stringify(body) }) });
const left = (days) => (days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`);
const emailNote = (r) =>
  r.emailed ? (r.daysLeft === 0 ? "No more emails for this year" : "We have emailed you about this one") : `Email ${DAYS_BEFORE.find(([d]) => d === r.daysBefore)?.[1]}`;

function ReminderForm({ reminder, onDone, onCancel }) {
  const [form, setForm] = useState(reminder ? { ...reminder } : EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = useRef(null);
  useEffect(() => first.current?.focus(), []);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const days = MONTH_DAYS[form.month - 1] || 31;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await send(reminder ? `/${reminder.id}` : "", reminder ? "PATCH" : "POST", form);
      toast.success("Reminder saved");
      onDone();
    } catch (err) {
      setError(err.message || "The reminder could not be saved. Please try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-white p-5 sm:p-7">
      <h3 className="font-display text-[22px] text-noir">{reminder ? "Change reminder" : "Add a date"}</h3>
      <fieldset className="mt-5">
        <legend className={LABEL}>What is it?</legend>
        <div className="mt-2 flex gap-2.5">
          {TYPES.map((t) => (
            <label key={t.key} className="cursor-pointer">
              <input type="radio" name="type" checked={form.type === t.key} onChange={() => set({ type: t.key })} className="peer sr-only" />
              <span className={cn("flex h-11 items-center rounded-full border px-5 text-[15px] peer-focus-visible:ring-2 peer-focus-visible:ring-bloom peer-focus-visible:ring-offset-2", form.type === t.key ? "border-bloom-dark bg-bloom-dark text-white" : "border-stone/50 text-noir hover:border-bloom-dark")}>{t.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="reminder-name" className={LABEL}>Whose day is it?</label>
          <input id="reminder-name" ref={first} required maxLength={60} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder={form.type === "BIRTHDAY" ? "For example, Mum" : "For example, Mum and Dad"} className={FIELD} />
        </div>
        <div className="grid grid-cols-[2fr_3fr] gap-3">
          <div>
            <label htmlFor="reminder-day" className={LABEL}>Day</label>
            <select id="reminder-day" required value={form.day} onChange={(e) => set({ day: e.target.value && Number(e.target.value) })} className={FIELD}>
              <option value="">Day</option>
              {Array.from({ length: days }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="reminder-month" className={LABEL}>Month</label>
            <select id="reminder-month" required value={form.month} onChange={(e) => { const month = e.target.value && Number(e.target.value); set({ month, day: form.day > (MONTH_DAYS[month - 1] || 31) ? "" : form.day }); }} className={FIELD}>
              <option value="">Month</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="reminder-before" className={LABEL}>When should we email you?</label>
          <select id="reminder-before" value={form.daysBefore} onChange={(e) => set({ daysBefore: Number(e.target.value) })} className={FIELD}>
            {DAYS_BEFORE.map(([d, label]) => <option key={d} value={d}>{label}</option>)}
          </select>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-[14px] text-[#A93226]">{error}</p>}
      <div className="mt-6 flex gap-3">
        <button type="submit" disabled={busy} className="h-12 rounded-full bg-bloom-dark px-7 text-[15px] text-white hover:bg-bloom-ink disabled:opacity-60">{busy ? "Saving…" : "Save reminder"}</button>
        <button type="button" onClick={onCancel} className="h-12 px-4 text-[15px] text-noir underline underline-offset-4">Cancel</button>
      </div>
    </form>
  );
}

function ReminderCard({ reminder: r, onEdit, onDeleted }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const type = TYPES.find((t) => t.key === r.type);
  const remove = async () => {
    setBusy(true);
    try {
      await send(`/${r.id}`, "DELETE");
      toast.success("Reminder deleted");
      onDeleted();
    } catch (err) {
      toast.error(err.message || "Could not delete the reminder");
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-col rounded-2xl border border-line bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="break-words font-display text-[22px] leading-tight text-noir">{r.name}</p>
          <p className="mt-1 text-[15px] text-stone">{type.label}, {r.day} {MONTHS[r.month - 1]}</p>
        </div>
        <p className={cn("shrink-0 rounded-full px-3 py-1 text-[13px]", r.daysLeft <= 14 ? "bg-bloom-dark text-white" : "bg-bloom-mist text-noir")}>{left(r.daysLeft)}</p>
      </div>
      <p className="mt-3 text-[14px] text-stone">{emailNote(r)}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
        {asking ? (
          <>
            <p className="w-full text-[14px] text-noir">Delete this reminder?</p>
            <button type="button" onClick={remove} disabled={busy} autoFocus className={SMALL}>Yes, delete</button>
            <button type="button" onClick={() => setAsking(false)} disabled={busy} className={SMALL}>Keep it</button>
          </>
        ) : (
          <>
            <Link href={type.href} className="flex h-10 items-center rounded-full bg-noir px-4 text-[14px] text-white hover:bg-bloom-dark">Choose a gift</Link>
            <button type="button" onClick={onEdit} aria-label={`Change reminder for ${r.name}`} className={SMALL}>Change</button>
            <button type="button" onClick={() => setAsking(true)} aria-label={`Delete reminder for ${r.name}`} className={SMALL}>Delete</button>
          </>
        )}
      </div>
    </li>
  );
}

export default function RemindersPage() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null); // null, "new" or a reminder

  const load = () =>
    send("", "GET").then((r) => { setData(r.data); setFailed(false); }).catch(() => setFailed(true));
  useEffect(() => { load(); }, []);

  const add = (
    <button type="button" onClick={() => setEditing("new")} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-noir px-5 text-[14px] text-white hover:bg-bloom-dark">
      <IconPlus className="h-4 w-4" stroke={1.6} /> Add a date
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl tracking-tight text-noir">My Reminders</h2>
          <p className="mt-1 text-[14px] text-stone">Save birthdays and anniversaries, and we will email you before each one, every year.</p>
        </div>
        {!editing && data?.reminders.length > 0 && add}
      </div>
      {data && !data.hasEmail && (
        <p className="rounded-2xl border border-line bg-white p-5 text-[15px] text-noir">Your account has no email address, so we cannot email you reminders. You can still keep your dates here.</p>
      )}
      {editing && (
        <ReminderForm key={editing.id || "new"} reminder={editing === "new" ? null : editing} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); load(); }} />
      )}
      {failed ? (
        <p role="alert" className="border border-line bg-white p-6 text-[15px] text-noir">Your reminders could not be loaded. Please refresh the page.</p>
      ) : !data ? (
        <div className="flex justify-center py-16"><IconLoader2 className="h-6 w-6 animate-spin text-gold" stroke={1.5} /></div>
      ) : data.reminders.length === 0 ? (
        !editing && (
          <div className="border border-line bg-white p-12 text-center">
            <IconBell className="mx-auto mb-4 h-8 w-8 text-stone" stroke={1.2} />
            <h3 className="font-display text-xl text-noir">No dates saved yet</h3>
            <p className="mb-6 mt-2 text-[14px] text-stone">Start with the next birthday you do not want to miss.</p>
            {add}
          </div>
        )
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.reminders.map((r) => <ReminderCard key={r.id} reminder={r} onEdit={() => setEditing(r)} onDeleted={() => { if (editing?.id === r.id) setEditing(null); load(); }} />)}
        </ul>
      )}
    </div>
  );
}
