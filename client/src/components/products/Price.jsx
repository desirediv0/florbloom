"use client";

import { useAuth } from "@/lib/auth-context";
import { usePriceVisibility } from "@/lib/price-visibility";
import HiddenPrice from "./HiddenPrice";

const rupees = (value) => `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** A product's price in one line: sales, "From" for several options, and prices hidden from guests */
export default function Price({ product, className = "", linked = false }) {
    const { isAuthenticated } = useAuth();
    const { loaded, hidePricesForGuests } = usePriceVisibility();
    if (!loaded) return <span className={`inline-block h-4 w-16 animate-pulse rounded bg-bloom-mist ${className}`} />;
    // `linked`: already inside a link, so the hidden price can't be one too
    if (hidePricesForGuests && !isAuthenticated) return <HiddenPrice href={linked ? undefined : "/auth"} className={className} />;

    const regular = product.regularPrice;
    const now = product.flashSale?.flashSalePrice ?? product.basePrice;
    if (now == null) return null;
    return (
        <span className={className}>
            {product.variantCount > 1 && "From "}
            {rupees(now)}
            {regular > now && (
                <>
                    {" "}
                    <s className="opacity-70"><span className="sr-only">instead of </span>{rupees(regular)}</s>
                </>
            )}
        </span>
    );
}
