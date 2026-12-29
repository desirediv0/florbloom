"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconCalendarHeart, IconCheck, IconLoader2 } from "@tabler/icons-react";
import { formatDeliveryDate } from "@/lib/delivery-context";
import { cn, fetchApi } from "@/lib/utils";

const STATUS = { ACTIVE: "Active", COMPLETED: "Finished", CANCELLED: "Cancelled" };
const showDate = (date) => formatDeliveryDate(date, { weekday: "short", day: "numeric", month: "long", year: "numeric" });

function Subscription({ subscription: s }) {
  const [all, setAll] = useState(false);
  const visits = s.visits.filter((v) => v.status !== "CANCELLED");
  const next = visits.find((v) => v.status === "PLANNED");
  const shown = all ? visits : visits.filter((v) => v.status === "PLANNED").slice(0, 4);
  return (
    <li className="rounded-2xl border border-line bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[24px] leading-tight text-noir">{s.planName} flowers</h3>
          <p className="mt-1 text-[15px] text-stone">{s.frequency}, {s.weekday}s, {s.time}</p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-[13px]", s.status === "ACTIVE" ? "bg-bloom-dark text-white" : "bg-bloom-mist text-noir")}>{STATUS[s.status]}</span>
      </div>
      {next && <p className="mt-5 text-[17px] text-noir">Next delivery: {showDate(next.date)}</p>}
      <p className="mt-1 text-[15px] text-stone">{s.delivered} of {s.deliveries} delivered</p>
      {shown.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {shown.map((v) => (
            <li key={v.id} className="flex items-center justify-between py-2.5 text-[15px] text-noir">
              {showDate(v.date)}
              {v.status === "DELIVERED" && <span className="flex items-center gap-1.5 text-[14px] text-green-800"><IconCheck className="h-4 w-4" stroke={2} />Delivered</span>}
            </li>
          ))}
        </ul>
      )}
      {visits.length > shown.length || all ? (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 py-1 text-[15px] text-bloom-dark underline underline-offset-4">{all ? "Show fewer dates" : "Show all dates"}</button>
      ) : null}
      <dl className="mt-5 grid gap-x-8 gap-y-3 text-[14px] sm:grid-cols-2">
        <div><dt className="text-stone">Delivered to</dt><dd className="mt-0.5 text-noir">{s.name}, {s.address}</dd></div>
        <div><dt className="text-stone">Paid</dt><dd className="mt-0.5 text-noir">₹{s.amount.toLocaleString("en-IN")}</dd></div>
        <div><dt className="text-stone">Number</dt><dd className="mt-0.5 text-noir">{s.number}</dd></div>
      </dl>
      {s.status === "ACTIVE" && <p className="mt-5 text-[14px] text-stone">To move a delivery or stop, <Link href="/contact" className="text-bloom-dark underline underline-offset-4">contact us</Link> at least 2 days before it.</p>}
    </li>
  );
}

export default function SubscriptionsPage() {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetchApi("/subscriptions/mine", { credentials: "include" }).then((r) => setRows(r.data.subscriptions)).catch(() => setFailed(true));
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl tracking-tight text-noir">Flower subscriptions</h2>
      {failed ? (
        <p role="alert" className="border border-line bg-white p-6 text-[15px] text-noir">Your subscriptions could not be loaded. Please refresh the page.</p>
      ) : !rows ? (
        <div className="flex justify-center py-16"><IconLoader2 className="h-6 w-6 animate-spin text-gold" stroke={1.5} /></div>
      ) : rows.length === 0 ? (
        <div className="border border-line bg-white p-12 text-center">
          <IconCalendarHeart className="mx-auto mb-4 h-8 w-8 text-stone" stroke={1.2} />
          <h3 className="font-display text-xl text-noir">No subscriptions yet</h3>
          <p className="mb-6 mt-2 text-[14px] text-stone">Fresh flowers for your home or office, on the day you choose.</p>
          <Link href="/flower-subscription" className="inline-flex h-12 items-center rounded-full bg-noir px-6 text-[14px] text-white hover:bg-bloom-dark">See flower subscriptions</Link>
        </div>
      ) : (
        <ul className="space-y-5">{rows.map((s) => <Subscription key={s.id} subscription={s} />)}</ul>
      )}
    </div>
  );
}
