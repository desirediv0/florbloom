import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ShippingSettingsPage from "./ShippingSettingsPage";
import ShiprocketSettingsPage from "./ShiprocketSettingsPage";
import DelhiverySettingsPage from "./DelhiverySettingsPage";
import { CourierTab, DefaultCourierCard } from "./CourierSettingsPage";

const TABS: { key: string; label: string; provider?: string }[] = [
  { key: "general", label: "General" },
  { key: "shiprocket", label: "Shiprocket" },
  { key: "delhivery", label: "Delhivery" },
  { key: "bluedart", label: "Blue Dart", provider: "BLUEDART" },
  { key: "dtdc", label: "DTDC", provider: "DTDC" },
  { key: "shadowfax", label: "Shadowfax", provider: "SHADOWFAX" },
];

/** One page for shipping charges and every courier (replaces four separate pages). */
export default function ShippingCouriersPage() {
  const [params, setParams] = useSearchParams();
  const [refresh, setRefresh] = useState(0);
  const tab = TABS.find((t) => t.key === params.get("tab")) || TABS[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Shipping &amp; Couriers</h1>
        <p className="text-sm text-muted-foreground">Shipping charges, and every courier you use, in one place.</p>
      </div>

      <DefaultCourierCard
        refreshKey={refresh}
        onNeedSetup={(provider) => {
          const t = TABS.find((x) => x.provider === provider);
          if (t) setParams({ tab: t.key }, { replace: true });
        }}
      />

      <div className="flex gap-1 overflow-x-auto border-b pb-2" role="tablist" aria-label="Shipping settings">
        {TABS.map((t) => (
          <Button
            key={t.key}
            role="tab"
            aria-selected={t.key === tab.key}
            variant={t.key === tab.key ? "secondary" : "ghost"}
            className="shrink-0"
            onClick={() => setParams(t.key === "general" ? {} : { tab: t.key }, { replace: true })}
          >
            {t.label}
          </Button>
        ))}
      </div>

      <div role="tabpanel">
        {tab.key === "general" && <ShippingSettingsPage />}
        {tab.key === "shiprocket" && <ShiprocketSettingsPage />}
        {tab.key === "delhivery" && <DelhiverySettingsPage />}
        {tab.provider && <CourierTab provider={tab.provider} onChanged={() => setRefresh((n) => n + 1)} />}
      </div>
    </div>
  );
}
