"use client";

import Link from "next/link";

/**
 * What a guest sees when prices are hidden: a blurred price-shaped placeholder.
 * It uses made-up digits, never the real price, so nothing can be read from the page.
 * Clicking it takes the visitor to log in.
 */
export default function HiddenPrice({ onClick, href, className = "" }) {
    const label = "Price hidden. Log in to see it.";
    const price = (
        <span
            aria-hidden="true"
            className={`inline-block select-none ${className}`}
            style={{ filter: "blur(6px)" }}
        >
            ₹1,299
        </span>
    );

    if (href) {
        return (
            <Link href={href} aria-label={label} className="inline-block cursor-pointer">
                {price}
            </Link>
        );
    }
    if (onClick) {
        return (
            <button type="button" onClick={onClick} aria-label={label} className="inline-block cursor-pointer text-left">
                {price}
            </button>
        );
    }
    return <span aria-label={label}>{price}</span>;
}
