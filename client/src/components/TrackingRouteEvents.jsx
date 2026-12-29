"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/analytics";

// The first page view is sent by the tracker's own script. This reports every later in-site navigation.
export default function TrackingRouteEvents() {
    const pathname = usePathname();
    const first = useRef(true);

    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        trackPageView();
    }, [pathname]);

    return null;
}
