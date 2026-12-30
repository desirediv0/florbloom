"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotifyForm } from "@/components/DeliveryPicker";
import { useAuth } from "@/lib/auth-context";
import { formatDeliveryDate, useDelivery } from "@/lib/delivery-context";
import { cn, fetchApi, loadScript } from "@/lib/utils";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const SAVED = "florbloom-subscription"; // Kept while the customer signs in
const ART = ["bouquet-blush", "bouquet-lilac", "bouquet-white"]; // Until a size has its own photo
const PAGE = "/flower-subscription";

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const longDate = (date) => formatDeliveryDate(date, { weekday: "long", day: "numeric", month: "long" });
const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

const FIELD = "mt-2 block h-12 w-full rounded-xl border border-stone/50 bg-white px-4 text-[16px] text-bloom-ink placeholder:text-stone focus:border-bloom-dark focus:outline-none focus:ring-2 focus:ring-bloom/40";
const LABEL = "block text-[15px] text-bloom-ink";
const RING = "peer-focus-visible:ring-2 peer-focus-visible:ring-bloom peer-focus-visible:ring-offset-2";

/** A row of buttons of which one is chosen */
function Choice({ title, name, options, value, onChange, note }) {
  return (
    <fieldset>
      <legend className="font-display text-[23px] text-bloom-ink sm:text-[26px]">{title}</legend>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {options.map((o) => (
          <label key={o.key} className="cursor-pointer">
            <input type="radio" name={name} checked={value === o.key} onChange={() => onChange(o.key)} className="peer sr-only" />
            <span className={cn("flex min-h-[46px] items-center gap-2 rounded-full border px-5 text-[15px] transition-colors", RING, value === o.key ? "border-bloom-dark bg-bloom-dark text-white" : "border-stone/50 text-bloom-ink hover:border-bloom-dark")}>
              {o.label}
              {o.extra && <span className={cn("text-[13px]", value === o.key ? "text-white/85" : "text-green-800")}>{o.extra}</span>}
            </span>
          </label>
        ))}
      </div>
      {note && <p className="mt-3 text-[15px] text-stone">{note}</p>}
    </fieldset>
  );
}

function Plans({ plans, value, onChange }) {
  return (
    <fieldset>
      <legend className="font-display text-[23px] text-bloom-ink sm:text-[26px]">Choose a size</legend>
      <div className="mt-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
        {plans.map((p, i) => (
          <label key={p.id} className="cursor-pointer">
            <input type="radio" name="plan" checked={value === p.id} onChange={() => onChange(p.id)} className="peer sr-only" />
            <span className={cn("flex h-full items-center gap-4 rounded-[20px] border-2 p-3 transition-colors sm:flex-col sm:items-stretch sm:gap-0", RING, value === p.id ? "border-bloom-dark bg-bloom-mist" : "border-line hover:border-bloom")}>
              <span className="relative block aspect-square w-[104px] shrink-0 overflow-hidden rounded-[14px] bg-bloom-mist sm:w-full">
                <Image src={p.image || `/art/${ART[i % ART.length]}.webp`} alt="" fill sizes="(max-width: 640px) 104px, 260px" className={p.image ? "object-cover" : cn("object-contain", ["p-5 sm:p-12", "p-3 sm:p-7", "p-1 sm:p-2"][Math.min(i, 2)])} />
              </span>
              <span className="block sm:px-1 sm:pb-1 sm:pt-4">
                <span className="block font-display text-[21px] leading-tight text-bloom-ink">{p.name}</span>
                <span className="mt-1 block text-[15px] text-bloom-ink">{rupees(p.price)} a delivery</span>
                {p.description && <span className="mt-1.5 block text-[14px] leading-snug text-stone">{p.description}</span>}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Done({ result, email }) {
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div className="max-w-[640px]">
      <h2 ref={heading} tabIndex={-1} className="font-display text-[36px] leading-[1.1] text-bloom-ink outline-none sm:text-[48px]">Your subscription is on</h2>
      <p className="mt-4 text-[17px] leading-relaxed text-stone">
        The first flowers arrive on {longDate(result.startDate)}. Your subscription number is {result.number}{email ? `, and we have sent the details to ${email}` : ""}.
      </p>
      <Link href="/account/subscriptions" className="mt-7 inline-flex h-12 items-center rounded-full bg-bloom-ink px-7 text-[15px] text-white hover:bg-bloom-dark">See my deliveries</Link>
    </div>
  );
}

export default function SubscriptionBuilder({ offer }) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { pincode: knownPincode } = useDelivery();
  const [form, setForm] = useState({
    planId: offer.plans[Math.min(1, offer.plans.length - 1)].id, place: "HOME", frequency: "WEEKLY", months: 3, weekday: 5, time: offer.times[0],
    name: "", phone: "", street: "", pincode: "", notes: "",
  });
  const [area, setArea] = useState(null); // answer for the typed pincode
  const [status, setStatus] = useState("idle"); // idle, busy
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const field = (name) => ({ id: `sub-${name}`, name, value: form[name], onChange: (e) => set({ [name]: e.target.value }) });

  // Back from signing in: the choices are still there
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVED));
      sessionStorage.removeItem(SAVED);
      if (saved) setForm((f) => ({ ...f, ...saved, planId: offer.plans.some((p) => p.id === saved.planId) ? saved.planId : f.planId, time: offer.times.includes(saved.time) ? saved.time : f.time }));
    } catch {
      // Nothing saved
    }
  }, [offer]);
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name || "", phone: f.phone || user.phone || "" }));
  }, [user]);
  useEffect(() => {
    if (knownPincode) setForm((f) => ({ ...f, pincode: f.pincode || knownPincode }));
  }, [knownPincode]);

  useEffect(() => {
    setArea(null);
    if (!/^\d{6}$/.test(form.pincode)) return;
    let current = true;
    fetchApi(`/public/delivery/options?pincode=${form.pincode}`)
      .then((r) => current && setArea(r.data))
      .catch((e) => current && setArea({ error: e.message || "Could not check this pincode. Please try again." }));
    return () => { current = false; };
  }, [form.pincode]);

  const plan = offer.plans.find((p) => p.id === form.planId);
  const frequency = offer.frequencies.find((f) => f.key === form.frequency);
  const duration = offer.durations.find((d) => d.months === form.months);
  const deliveries = frequency.perMonth * form.months;
  const full = plan.price * deliveries;
  const total = Math.round(full * (1 - duration.discount / 100));
  const firstDate = offer.firstDates[form.weekday];

  const submit = async (e) => {
    e.preventDefault();
    if (status === "busy" || !offer.open) return;
    if (!isAuthenticated) {
      try { sessionStorage.setItem(SAVED, JSON.stringify(form)); } catch { /* the choices are just not kept */ }
      router.push(`/auth?redirect=${encodeURIComponent(PAGE)}`);
      return;
    }
    if (!area?.serviceable) {
      setError(area?.serviceable === false ? "We don't deliver to this pincode yet." : area?.error || "Please wait until we have checked your pincode.");
      return;
    }
    setStatus("busy");
    setError("");
    const fail = (message) => { setError(message); setStatus("idle"); };
    try {
      const { data: payment } = await fetchApi("/subscriptions/start", { method: "POST", credentials: "include", body: JSON.stringify({ ...form, amount: total }) });
      if (!(await loadScript("https://checkout.razorpay.com/v1/checkout.js").catch(() => false))) throw new Error("The payment page could not be loaded. Please try again.");
      new window.Razorpay({
        key: payment.key, amount: payment.amount, currency: payment.currency, order_id: payment.orderId,
        name: "Florbloom", description: `Flower subscription, ${plan.name}`,
        prefill: { name: form.name, email: user?.email || "", contact: form.phone },
        theme: { color: "#6B46A8" },
        modal: { ondismiss: () => fail("The payment was not completed. Nothing has been ordered.") },
        handler: async (paid) => {
          try {
            const res = await fetchApi("/subscriptions/confirm", { method: "POST", credentials: "include", body: JSON.stringify(paid) });
            setResult(res.data);
          } catch {
            // The server asks Razorpay again a few minutes later, so the payment is not lost
            fail("We are still waiting for the payment to be confirmed. Please do not pay again. Look under Subscriptions in your account in about 15 minutes, or contact us.");
          }
        },
      }).open();
    } catch (err) {
      fail(err.message || "Something went wrong. Please try again.");
    }
  };

  if (result) return <Done result={result} email={user?.email} />;

  return (
    <>
    <form onSubmit={submit} className="grid gap-12 lg:grid-cols-[1fr_380px] lg:gap-16">
      <div className="space-y-11">
        <Plans plans={offer.plans} value={form.planId} onChange={(planId) => set({ planId })} />
        <Choice title="Where do the flowers go?" name="place" options={offer.places} value={form.place} onChange={(place) => set({ place })} />
        <Choice title="How often?" name="frequency" options={offer.frequencies} value={form.frequency} onChange={(key) => set({ frequency: key })} />
        <Choice
          title="For how long?" name="months" value={form.months} onChange={(months) => set({ months })}
          options={offer.durations.map((d) => ({ key: d.months, label: plural(d.months, "month"), extra: d.discount > 0 && `${d.discount}% off` }))}
          note={plural(deliveries, "delivery", "deliveries")}
        />
        <Choice
          title="On which day?" name="weekday" value={form.weekday} onChange={(weekday) => set({ weekday })}
          options={DAY_ORDER.map((d) => ({ key: d, label: DAYS[d] }))} note={`First delivery: ${longDate(firstDate)}`}
        />
        <Choice title="At what time?" name="time" options={offer.times.map((t) => ({ key: t, label: t }))} value={form.time} onChange={(time) => set({ time })} />

        <fieldset>
          <legend className="font-display text-[23px] text-bloom-ink sm:text-[26px]">Delivery address</legend>
          <div className="mt-5 grid gap-x-5 gap-y-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="sub-pincode" className={LABEL}>Pincode</label>
              <input {...field("pincode")} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} required pattern="\d{6}" title="6 digits" inputMode="numeric" autoComplete="postal-code" className={cn(FIELD, "sm:max-w-[220px]")} />
              <div role="status" className="mt-2 text-[14px]">
                {area?.serviceable && <p className="text-green-800">Yes, we deliver to {[...new Set([area.area, area.city].filter(Boolean))].join(", ") || area.pincode}.</p>}
                {area?.serviceable === false && <p className="text-[#A93226]">We don&apos;t deliver to {area.pincode} yet. Leave your email below the form and we will tell you when we do.</p>}
                {area?.error && <p className="text-[#A93226]">{area.error}</p>}
              </div>
            </div>
            <div>
              <label htmlFor="sub-name" className={LABEL}>Name</label>
              <input {...field("name")} required maxLength={100} autoComplete="name" className={FIELD} />
            </div>
            <div>
              <label htmlFor="sub-phone" className={LABEL}>Phone</label>
              <input {...field("phone")} type="tel" required maxLength={16} autoComplete="tel" className={FIELD} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sub-street" className={LABEL}>Address</label>
              <input {...field("street")} required minLength={5} maxLength={300} autoComplete="street-address" placeholder="House or shop number, building, street" className={FIELD} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sub-notes" className={LABEL}>Notes <span className="text-stone">(optional)</span></label>
              <textarea {...field("notes")} rows={3} maxLength={500} placeholder="Colours you like, flowers to leave out, who to ask for" className={cn(FIELD, "h-auto py-3")} />
            </div>
          </div>
        </fieldset>
      </div>

      <aside className="lg:sticky lg:top-40 lg:self-start">
        <div className="rounded-[24px] bg-bloom-mist p-6 sm:p-8">
          <h2 className="font-display text-[26px] leading-tight text-bloom-ink">Your subscription</h2>
          <dl className="mt-5 space-y-3 text-[15px]">
            {[
              ["Size", plan.name], ["How often", frequency.label], ["Day", `${DAYS[form.weekday]}, ${form.time}`], ["First delivery", longDate(firstDate)],
              [plural(deliveries, "delivery", "deliveries"), rupees(full)], ...(duration.discount > 0 ? [[`${duration.discount}% off`, `−${rupees(full - total)}`]] : []), ["Delivery", "Included"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-5"><dt className="text-stone">{label}</dt><dd className="text-right text-bloom-ink">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-5 flex items-baseline justify-between gap-4 border-t border-bloom/30 pt-5" aria-live="polite">
            <span className="text-[16px] text-bloom-ink">{offer.open ? "To pay now" : "Total"}</span>
            <span className="font-display text-[32px] leading-none text-bloom-ink">{rupees(total)}</span>
          </p>
          {error && <p role="alert" className="mt-5 text-[15px] leading-relaxed text-[#A93226]">{error}</p>}
          {offer.open ? (
            <button type="submit" formNoValidate={!isAuthenticated} disabled={status === "busy"} className="mt-6 h-[52px] w-full rounded-full bg-bloom-dark text-[16px] text-white transition-colors hover:bg-bloom-ink disabled:opacity-60">
              {status === "busy" ? "Please wait…" : isAuthenticated ? `Pay ${rupees(total)}` : "Sign in to continue"}
            </button>
          ) : (
            <div className="mt-6 rounded-2xl bg-white p-5">
              <p className="font-display text-[21px] text-bloom-ink">Coming soon</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-stone">You cannot order a subscription yet. <Link href="/contact" className="text-bloom-dark underline underline-offset-4">Contact us</Link> if you would like to know when it opens.</p>
            </div>
          )}
          {offer.open && <p className="mt-4 text-[14px] leading-relaxed text-stone">You pay once for all deliveries. It does not renew by itself. Our <Link href="/terms" className="underline underline-offset-4">terms</Link> apply.</p>}
        </div>
      </aside>
    </form>
    {/* A form can not be inside another form */}
    {area?.serviceable === false && <div className="mt-8 max-w-[560px]"><NotifyForm key={area.pincode} pincode={area.pincode} /></div>}
    </>
  );
}
