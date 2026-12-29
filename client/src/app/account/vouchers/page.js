"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconCheck, IconCopy, IconLoader2, IconTicket } from "@tabler/icons-react";
import { toast } from "sonner";
import { fetchApi, formatCurrency } from "@/lib/utils";

// The admin picks whole days, saved as midnight UTC
const day = (date) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const rupees = (amount) => formatCurrency(amount).replace(/\.00$/, "");

function Voucher({ voucher: v }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(v.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Please note the code down.");
    }
  };
  const rules = [
    v.appliesTo.length > 0 && `On ${v.appliesTo.slice(0, 3).join(", ")}${v.appliesTo.length > 3 ? " and more" : ""}`,
    v.minOrderAmount && `On orders of ${rupees(v.minOrderAmount)} or more`,
    v.endDate && !v.used && `Use by ${day(v.endDate)}`,
  ].filter(Boolean);

  return (
    <li className={`flex flex-col rounded-2xl border border-line p-6 ${v.used ? "bg-ivory" : "bg-white"}`}>
      <p className={`font-display text-[30px] leading-none ${v.used ? "text-stone" : "text-bloom-dark"}`}>
        {v.discountType === "PERCENTAGE" ? `${v.discountValue}%` : rupees(v.discountValue)} off
      </p>
      {v.description && <p className="mt-3 text-[15px] text-noir">{v.description}</p>}
      {rules.length > 0 && <ul className="mt-3 space-y-1 text-[14px] text-stone">{rules.map((r) => <li key={r}>{r}</li>)}</ul>}
      <div className="mt-auto pt-5">
        <div className="flex min-h-[44px] items-center justify-between gap-3 border-t border-dashed border-line pt-4">
          <span className={`break-all text-[15px] font-medium tracking-wide ${v.used ? "text-stone" : "text-noir"}`}>{v.code}</span>
          {v.used ? (
            <span className="text-[14px] text-stone">Used</span>
          ) : (
            <button type="button" onClick={copy} aria-label={`Copy code ${v.code}`} className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-line px-4 text-[14px] text-noir hover:border-bloom-dark">
              {copied ? <IconCheck className="h-4 w-4" stroke={1.6} /> : <IconCopy className="h-4 w-4" stroke={1.6} />}
              {copied ? "Copied" : "Copy code"}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchApi("/users/vouchers", { credentials: "include" })
      .then((r) => setVouchers(r.data.vouchers))
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl text-noir tracking-tight">Gift Vouchers</h2>
        <p className="mt-1 text-[14px] text-stone">Each code works once, with your account&apos;s email. Enter it in your bag.</p>
      </div>
      {failed ? (
        <p role="alert" className="border border-line bg-white p-6 text-[15px] text-noir">Your vouchers could not be loaded. Please refresh the page.</p>
      ) : !vouchers ? (
        <div className="flex justify-center py-16"><IconLoader2 className="h-6 w-6 animate-spin text-gold" stroke={1.5} /></div>
      ) : vouchers.length === 0 ? (
        <div className="border border-line bg-white p-12 text-center">
          <IconTicket className="mx-auto mb-4 h-8 w-8 text-stone" stroke={1.2} />
          <h3 className="font-display text-xl text-noir">No vouchers yet</h3>
          <p className="mb-6 mt-2 text-[14px] text-stone">When we give you a voucher, you will find it here.</p>
          <Link href="/products" className="inline-flex h-12 items-center bg-noir px-6 text-[14px] text-ivory hover:bg-gold-dark">Browse gifts</Link>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">{vouchers.map((v) => <Voucher key={v.id} voucher={v} />)}</ul>
      )}
    </div>
  );
}
