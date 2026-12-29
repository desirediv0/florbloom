import { useEffect, useRef } from "react";

// Same steps as server/utils/orderStatus.js. PENDING (cash) and PAID (online) both mean "placed".
export const ORDER_STEPS = [
    { label: "Order placed", statuses: ["PENDING", "PAID"] },
    { label: "Confirmed", statuses: ["CONFIRMED"] },
    { label: "Preparing", statuses: ["PROCESSING"] },
    { label: "Out for delivery", statuses: ["SHIPPED"] },
    { label: "Delivered", statuses: ["DELIVERED"] },
];

const OTHER = { CANCELLED: "Cancelled", REFUNDED: "Refunded", RETURN_APPROVED: "Return approved", RETURN_COMPLETED: "Returned" };

export const orderStatusLabel = (status) =>
    ORDER_STEPS.find((s) => s.statuses.includes(status))?.label || OTHER[status] || status;

const STYLES = {
    DELIVERED: "bg-green-50 text-green-800 border-green-200",
    CANCELLED: "bg-red-50 text-red-700 border-red-200",
    REFUNDED: "bg-gray-50 text-gray-700 border-gray-200",
};
export const orderStatusStyle = (status) => STYLES[status] || "bg-bloom-mist text-bloom-dark border-bloom/40";

const isMoving = (status) => ["PENDING", "PAID", "CONFIRMED", "PROCESSING", "SHIPPED"].includes(status);

/**
 * Keeps an open order page up to date: refreshes every 20 seconds while the page is
 * on screen, and at once when the customer comes back to it. Stops when nothing can change.
 */
export function useLiveOrders(statuses, refresh) {
    const active = statuses.some(isMoving);
    const latest = useRef(refresh);
    latest.current = refresh;
    useEffect(() => {
        if (!active) return;
        const run = () => document.visibilityState === "visible" && latest.current();
        const timer = setInterval(run, 20000);
        document.addEventListener("visibilitychange", run);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", run);
        };
    }, [active]);
}
