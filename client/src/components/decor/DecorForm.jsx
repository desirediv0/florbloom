"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cn, fetchApi } from "@/lib/utils";

// The same list is in server/utils/enquiry.js
const EVENT_TYPES = ["Birthday", "Wedding", "Anniversary", "Other"];
const EMPTY = { eventType: "", name: "", phone: "", email: "", eventDate: "", venue: "", message: "" };
const FIELD = "mt-2 block w-full rounded-xl border border-stone/50 bg-white px-4 text-[16px] text-bloom-ink placeholder:text-stone focus:border-bloom-dark focus:outline-none focus:ring-2 focus:ring-bloom/40";
const LABEL = "block text-[15px] text-bloom-ink";

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** Enquiry form for event decor. ?event=wedding in the address picks the event type. */
export default function DecorForm() {
  const event = useSearchParams().get("event");
  const [form, setForm] = useState(EMPTY);
  const [minDate, setMinDate] = useState();
  const [status, setStatus] = useState("idle"); // idle, sending, sent
  const [error, setError] = useState("");
  const thanks = useRef(null);

  useEffect(() => setMinDate(today()), []);
  useEffect(() => {
    const type = EVENT_TYPES.find((t) => t.toLowerCase() === event);
    if (type) setForm((f) => ({ ...f, eventType: type }));
  }, [event]);
  useEffect(() => {
    if (status === "sent") thanks.current?.focus();
  }, [status]);

  const field = (name) => ({ id: `decor-${name}`, name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError("");
    try {
      await fetchApi("/content/contact", { method: "POST", body: JSON.stringify({ ...form, form: "decor" }) });
      setStatus("sent");
    } catch (err) {
      setError(err.message || "Your enquiry could not be sent. Please try again.");
      setStatus("idle");
    }
  };

  if (status === "sent") {
    return (
      <div className="rounded-[24px] bg-white p-7 sm:p-12">
        <h3 ref={thanks} tabIndex={-1} className="font-display text-[28px] leading-tight text-bloom-ink outline-none sm:text-[34px]">Thank you, {form.name.trim()}</h3>
        <p className="mt-3 max-w-[48ch] text-[16px] leading-relaxed text-stone">We have received your enquiry and will contact you on {form.phone.trim()} or {form.email.trim()}.</p>
        <button type="button" onClick={() => { setForm(EMPTY); setStatus("idle"); }} className="mt-6 py-2 text-[15px] text-bloom-dark underline underline-offset-4">Send another enquiry</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[24px] bg-white p-5 sm:p-10">
      <p className="text-[14px] text-stone">Please fill in everything not marked optional.</p>
      <fieldset className="mt-5">
        <legend className={LABEL}>Event type</legend>
        <div className="mt-2.5 flex flex-wrap gap-2.5">
          {EVENT_TYPES.map((t) => (
            <label key={t} className="cursor-pointer">
              <input type="radio" name="eventType" value={t} required checked={form.eventType === t} onChange={() => setForm({ ...form, eventType: t })} className="peer sr-only" />
              <span className={cn("flex h-11 items-center rounded-full border px-5 text-[15px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-bloom peer-focus-visible:ring-offset-2", form.eventType === t ? "border-bloom-dark bg-bloom-dark text-white" : "border-stone/50 text-bloom-ink hover:border-bloom-dark")}>{t}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 grid gap-x-5 gap-y-6 sm:grid-cols-2">
        <div>
          <label htmlFor="decor-name" className={LABEL}>Name</label>
          <input {...field("name")} required maxLength={100} autoComplete="name" className={cn(FIELD, "h-12")} />
        </div>
        <div>
          <label htmlFor="decor-phone" className={LABEL}>Phone</label>
          <input {...field("phone")} type="tel" required maxLength={30} autoComplete="tel" className={cn(FIELD, "h-12")} />
        </div>
        <div>
          <label htmlFor="decor-email" className={LABEL}>Email</label>
          <input {...field("email")} type="email" required maxLength={200} autoComplete="email" className={cn(FIELD, "h-12")} />
        </div>
        <div>
          <label htmlFor="decor-eventDate" className={LABEL}>Event date <span className="text-stone">(optional)</span></label>
          <input {...field("eventDate")} type="date" min={minDate} className={cn(FIELD, "h-12 appearance-none")} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="decor-venue" className={LABEL}>Venue or city</label>
          <input {...field("venue")} required maxLength={150} placeholder="For example, a banquet hall in Gurugram" className={cn(FIELD, "h-12")} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="decor-message" className={LABEL}>Theme and notes <span className="text-stone">(optional)</span></label>
          <textarea {...field("message")} rows={4} maxLength={3000} placeholder="Colours, theme, number of guests, or anything you have in mind" className={cn(FIELD, "py-3")} />
        </div>
      </div>

      {error && <p role="alert" className="mt-5 text-[15px] text-[#A93226]">{error}</p>}
      <button type="submit" disabled={status === "sending"} className="mt-7 h-[52px] w-full rounded-full bg-bloom-dark px-9 text-[16px] text-white transition-colors hover:bg-bloom-ink disabled:opacity-60 sm:w-auto">
        {status === "sending" ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
