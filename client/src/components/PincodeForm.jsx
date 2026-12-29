"use client";

import { useEffect, useState } from "react";
import { useDelivery } from "@/lib/delivery-context";

/** Small pincode check for the header and home page. The choice is shared with the product page. */
export default function PincodeForm({ id, autoFocus = false }) {
  const { options, pincode, unserviceable, checkPincode, loading, error } = useDelivery();
  const [value, setValue] = useState("");

  useEffect(() => setValue(pincode), [pincode]);

  const submit = (e) => {
    e.preventDefault();
    if (/^\d{6}$/.test(value)) checkPincode(value);
  };
  const area = [options?.area, options?.city].filter(Boolean).join(", ") || pincode;

  return (
    <form onSubmit={submit}>
      <label htmlFor={id} className="text-[14px] text-bloom-ink">Delivery pincode</label>
      <div className="mt-1.5 flex gap-2">
        <input
          id={id} value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric" autoComplete="postal-code" placeholder="e.g. 110078" autoFocus={autoFocus}
          className="h-12 min-w-0 flex-1 rounded-full border border-bloom/40 bg-white px-5 text-[16px] text-bloom-ink placeholder:text-stone/70"
        />
        <button disabled={loading || value.length !== 6} className="h-12 shrink-0 rounded-full bg-bloom-dark px-6 text-[15px] text-white transition-colors hover:bg-bloom-ink disabled:bg-bloom-dark/45">
          {loading ? "Checking" : "Check"}
        </button>
      </div>
      <p role="status" className="mt-2.5 min-h-[20px] text-[14px]">
        {error ? <span className="text-red-700">{error}</span>
          : unserviceable ? <span className="text-red-700">We don&apos;t deliver to {pincode} yet. We cover parts of Delhi and Gurugram.</span>
          : pincode ? <span className="text-green-800">Yes, we deliver to {area}.</span> : null}
      </p>
    </form>
  );
}
