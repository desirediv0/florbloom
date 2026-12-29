"use client";

import { useProductMarks } from "@/lib/product-marks";

/** The badges the admin gave this product, in the admin's colours */
export default function ProductBadges({ productId, large = false }) {
    const { badges } = useProductMarks(productId);
    return badges.map((badge) => (
        <span
            key={badge.id}
            className={`w-fit rounded-full font-medium leading-none shadow-sm ${large ? "px-3.5 py-2 text-[13px]" : "px-2.5 py-1.5 text-xs"}`}
            style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
        >
            {badge.text}
        </span>
    ));
}
