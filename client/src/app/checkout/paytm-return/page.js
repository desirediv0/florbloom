"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, CheckCircle2, XCircle, Clock } from "lucide-react";
import { fetchApi } from "@/lib/utils";
import { useCart } from "@/lib/cart-context";
import { trackEvent } from "@/lib/analytics";

// Paytm sends the customer back here. The server already checked the payment with Paytm;
// this page asks it to create the order from that confirmed payment.
function PaytmReturn() {
    const params = useSearchParams();
    const router = useRouter();
    const { clearCart } = useCart();
    const orderId = params.get("orderId") || "";
    const status = params.get("status") || "failed";
    const gw = params.get("gateway");
    const gateway = ["PHONEPE", "STRIPE", "PAYPAL"].includes(gw) ? gw : "PAYTM";
    const gatewayName = { PHONEPE: "PhonePe", STRIPE: "Stripe", PAYPAL: "PayPal" }[gateway] || "Paytm";
    const [state, setState] = useState(status === "success" ? "creating" : status);
    const [message, setMessage] = useState("");
    const started = useRef(false);

    useEffect(() => {
        if (status !== "success" || !orderId || started.current) return;
        started.current = true;
        (async () => {
            try {
                const res = await fetchApi("/payment/verify", {
                    method: "POST",
                    credentials: "include",
                    body: JSON.stringify({ paymentGateway: gateway, paytmOrderId: orderId }),
                });
                if (!res.success) throw new Error(res.message || "Could not confirm the order");
                trackEvent("purchase", { value: Number(res.data?.finalAmount), transactionId: String(res.data?.orderNumber || orderId) });
                setState("done");
                try { await clearCart(); } catch { /* cart is already cleared by the server */ }
                setTimeout(() => router.push("/account/orders?success=true"), 1800);
            } catch (err) {
                setMessage(err.message || "Something went wrong");
                setState("error");
            }
        })();
    }, [status, orderId, gateway, router, clearCart]);

    const box = (icon, title, text, action) => (
        <div className="min-h-[70vh] flex items-center justify-center px-4">
            <div className="max-w-md w-full bg-white border border-black/5 rounded-lg p-8 text-center">
                <div className="flex justify-center mb-4">{icon}</div>
                <h1 className="text-lg font-medium text-black mb-2">{title}</h1>
                <p className="text-sm text-black/50 mb-6">{text}</p>
                {action}
            </div>
        </div>
    );

    if (state === "creating") return box(<Loader2 className="h-10 w-10 animate-spin text-black/40" />, "Confirming your payment…", "Please don't close this page.");
    if (state === "done") return box(<CheckCircle2 className="h-10 w-10 text-green-600" />, "Payment successful", "Your order is confirmed. Taking you to your orders…");
    if (state === "pending") {
        return box(<Clock className="h-10 w-10 text-amber-500" />, "Payment is pending", `${gatewayName} hasn't confirmed this payment yet. If money was deducted, your order will appear in My Orders shortly. Please don't pay again.`,
            <Link href="/account/orders" className="text-xs uppercase tracking-widest underline">View my orders</Link>);
    }
    return box(<XCircle className="h-10 w-10 text-red-500" />, "Payment not completed", message || "Your payment was cancelled or failed. No money was taken for this order, or it will be refunded by your bank.",
        <Link href="/checkout" className="inline-block bg-black text-white text-[10px] uppercase tracking-[0.2em] px-6 py-3 rounded-md">Try again</Link>);
}

export default function PaytmReturnPage() {
    return (
        <Suspense fallback={null}>
            <PaytmReturn />
        </Suspense>
    );
}
