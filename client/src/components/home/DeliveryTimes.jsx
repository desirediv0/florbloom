"use client";

import { IconClockHour4, IconMoonStars, IconSunHigh, IconTruckDelivery } from "@tabler/icons-react";
import PincodeForm from "@/components/PincodeForm";
import { useDelivery } from "@/lib/delivery-context";
import { formatCurrency } from "@/lib/utils";
import { Heading, WRAP } from "./Heading";

const TYPES = [
  { code: "SAME_DAY", Icon: IconSunHigh, name: "Same-day", text: "Order before the daily cut-off and it is delivered today." },
  { code: "MIDNIGHT", Icon: IconMoonStars, name: "Midnight", text: "At the door between 11 PM and 12 AM, before the day begins." },
  { code: "FIXED_TIME", Icon: IconClockHour4, name: "Fixed-time", text: "Pick the exact hour, from breakfast to dinner." },
  { code: "STANDARD", Icon: IconTruckDelivery, name: "Standard", text: "Choose a day and a wider window when the hour does not matter." },
];

export default function DeliveryTimes() {
  const { options } = useDelivery();
  // Charges depend on the area, so they appear once a pincode has been checked
  const chargeOf = (code) => (options?.serviceable ? options.methods?.find((m) => m.code === code)?.charge : undefined);

  return (
    <section className={`${WRAP} pt-14 md:pt-20`}>
      <div className="grid gap-8 rounded-[24px] border border-line p-6 sm:p-9 lg:grid-cols-[1fr_1.5fr] lg:gap-14 lg:p-12">
        <div>
          <Heading title="When should it arrive?" text="One time slot covers your whole order. Check your pincode to see what is open near you." />
          <PincodeForm id="home-pincode" />
        </div>
        <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:self-center">
          {TYPES.map(({ code, Icon, name, text }) => {
            const charge = chargeOf(code);
            return (
              <li key={code} className="flex gap-4">
                <Icon className="mt-0.5 h-7 w-7 shrink-0 text-bloom-dark" stroke={1.4} />
                <div>
                  <h3 className="flex flex-wrap items-baseline gap-x-2 text-[17px] text-bloom-ink">
                    {name}
                    {charge !== undefined && <span className="text-[14px] text-bloom-dark">{charge > 0 ? formatCurrency(charge) : "Free"}</span>}
                  </h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-stone">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
