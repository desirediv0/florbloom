import { IconCheck } from "@tabler/icons-react";
import { ORDER_STEPS } from "@/lib/order-status";

const when = (date) =>
    new Date(date).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** The five steps of an order, with the time each one was reached. Down the page on phones, across on wider screens. */
export default function OrderProgress({ order }) {
    const current = ORDER_STEPS.findIndex((s) => s.statuses.includes(order.status));
    if (current < 0) return null;
    const timeOf = (step, i) =>
        i === 0 ? order.createdAt : order.statusEvents?.filter((e) => step.statuses.includes(e.status)).at(-1)?.createdAt;

    return (
        <section aria-labelledby="order-progress" className="bg-white border border-line p-6">
            <h3 id="order-progress" className="text-base text-noir font-medium mb-5">{ORDER_STEPS[current].label}</h3>
            <ol className="flex flex-col sm:flex-row">
                {ORDER_STEPS.map((step, i) => {
                    const done = i <= current;
                    const time = done && timeOf(step, i);
                    const last = i === ORDER_STEPS.length - 1;
                    return (
                        <li key={step.label} aria-current={i === current ? "step" : undefined} className={`relative flex gap-3 sm:flex-1 sm:flex-col sm:gap-2.5 ${last ? "" : "pb-6 sm:pb-0"}`}>
                            {!last && (
                                <span aria-hidden="true" className={`absolute left-[11px] top-6 bottom-0 w-0.5 sm:left-6 sm:right-0 sm:top-[11px] sm:bottom-auto sm:h-0.5 sm:w-auto ${i < current ? "bg-bloom-dark" : "bg-line"}`} />
                            )}
                            <span className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-bloom-dark bg-bloom-dark text-white" : "border-line bg-white"}`}>
                                {done && <IconCheck className="h-3.5 w-3.5" stroke={3} aria-hidden="true" />}
                            </span>
                            <span className="sm:pr-3">
                                <span className={`block text-sm ${i === current ? "font-medium text-noir" : done ? "text-noir" : "text-stone"}`}>{step.label}</span>
                                {time && <span className="block text-xs text-stone mt-0.5">{when(time)}</span>}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
