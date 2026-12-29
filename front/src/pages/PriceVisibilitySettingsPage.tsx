import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Check, Eye, EyeOff, Loader2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { useLanguage } from "@/context/LanguageContext";
import { usePermission } from "@/hooks/usePermission";
import { cn } from "@/lib/utils";

const errorText = (err: any, fallback: string) => err?.response?.data?.message || err?.message || fallback;

/** A small mock of a storefront product card, as a guest would see it. */
function GuestPreview({ hidden }: { hidden: boolean }) {
  return (
    <div className="mx-auto w-full max-w-[220px] rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-sm">
      <div className="mb-3 flex aspect-[4/5] items-center justify-center rounded-lg bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB]">
        <ShoppingBag className="h-10 w-10 text-[#9CA3AF]" />
      </div>
      <p className="truncate text-sm font-medium text-[#1F2937]">Sample Product</p>
      <div className="mt-1.5 min-h-[22px]">
        {hidden ? (
          <span aria-hidden="true" className="select-none text-sm font-semibold text-[#1F2937]" style={{ filter: "blur(6px)" }}>
            ₹1,299
          </span>
        ) : (
          <span className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-[#1F2937]">₹899</span>
            <span className="text-xs text-[#9CA3AF] line-through">₹1,299</span>
          </span>
        )}
      </div>
      <div
        className={cn(
          "mt-3 rounded-md border py-2 text-center text-[10px] font-semibold uppercase tracking-[0.15em]",
          hidden ? "border-[#E5E7EB] text-[#9CA3AF]" : "border-[#1F2937] text-[#1F2937]"
        )}
      >
        Add to bag
      </div>
    </div>
  );
}

export default function PriceVisibilitySettingsPage() {
  const { t } = useLanguage();
  const { canUpdate } = usePermission("settings");

  const [saved, setSaved] = useState(false);
  const [hideForGuests, setHideForGuests] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const response = await api.get("/api/admin/price-visibility-settings");
      if (response.data?.success) {
        const value = !!(response.data.data?.hidePricesForGuests ?? false);
        setSaved(value);
        setHideForGuests(value);
      } else {
        setLoadError(response.data?.message || t("price_visibility.messages.load_error"));
      }
    } catch (err: any) {
      setLoadError(errorText(err, t("price_visibility.messages.load_error")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = hideForGuests !== saved;

  const handleSave = async () => {
    try {
      setSaving(true);
      const response = await api.patch("/api/admin/price-visibility-settings", {
        hidePricesForGuests: hideForGuests,
      });
      if (response.data?.success) {
        setSaved(hideForGuests);
        toast.success(t("price_visibility.messages.save_success"));
      } else {
        toast.error(response.data?.message || "Failed to update settings");
      }
    } catch (err: any) {
      toast.error(errorText(err, "Failed to update settings"));
    } finally {
      setSaving(false);
    }
  };

  const options = [
    {
      hidden: false,
      title: "Show prices to everyone",
      description: "Every visitor sees prices and can add products to the bag right away.",
      Icon: Eye,
    },
    {
      hidden: true,
      title: "Hide prices from guests",
      description: "Visitors who are not logged in see a blurred price and must log in to see it. Logged-in customers see normal prices.",
      Icon: EyeOff,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">
            {t("price_visibility.title")}
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">{t("price_visibility.description")}</p>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : loadError ? (
        <Card className="rounded-xl border-[#FEE2E2]">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF2F2]">
              <AlertTriangle className="h-7 w-7 text-[#EF4444]" />
            </div>
            <p className="font-semibold text-[#1F2937]">Couldn&apos;t load this setting</p>
            <p className="max-w-sm text-sm text-[#9CA3AF]">{loadError}</p>
            <Button onClick={load}>Try again</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_300px]">
          <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <CardHeader>
              <CardTitle className="text-lg">{t("price_visibility.card_title")}</CardTitle>
              <CardDescription>Choose what visitors who are not logged in can see.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div role="radiogroup" className="grid gap-3">
                {options.map(({ hidden, title, description, Icon }) => {
                  const selected = hideForGuests === hidden;
                  return (
                    <button
                      key={String(hidden)}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!canUpdate}
                      onClick={() => setHideForGuests(hidden)}
                      className={cn(
                        "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                        selected ? "border-[#4CAF50] bg-[#E8F5E9]" : "border-[#E5E7EB] hover:bg-[#F9FAFB]",
                        !canUpdate && "cursor-not-allowed opacity-70"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full",
                          selected ? "bg-[#4CAF50] text-white" : "bg-[#F3F4F6] text-[#6B7280]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-[#1F2937]">{title}</span>
                        <span className="mt-0.5 block text-sm text-[#6B7280]">{description}</span>
                      </span>
                      <span
                        className={cn(
                          "mt-1 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border",
                          selected ? "border-[#4CAF50] bg-[#4CAF50] text-white" : "border-[#D1D5DB]"
                        )}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <ul className="space-y-1 rounded-lg bg-[#F3F7F6] p-4 text-sm text-[#4B5563]">
                <li>{t("price_visibility.info_list.1")}</li>
                <li>{t("price_visibility.info_list.2")}</li>
                <li>{t("price_visibility.info_list.3")}</li>
                <li>{t("price_visibility.info_list.4")}</li>
              </ul>

              {canUpdate && (
                <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    {dirty ? "You have unsaved changes." : "Everything is saved."}
                  </p>
                  <div className="flex gap-3">
                    <Button variant="outline" disabled={!dirty || saving} onClick={() => setHideForGuests(saved)}>
                      Reset
                    </Button>
                    <Button onClick={handleSave} disabled={!dirty || saving}>
                      {saving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {t("price_visibility.saving")}
                        </>
                      ) : (
                        t("price_visibility.save_button")
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* What a guest sees */}
          <Card className="rounded-xl border-[#E5E7EB] bg-[#F9FAFB] shadow-none lg:sticky lg:top-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-[#4B5563]">What a guest sees</CardTitle>
            </CardHeader>
            <CardContent>
              <GuestPreview hidden={hideForGuests} />
              <p className="mt-3 text-center text-xs text-[#9CA3AF]">
                {hideForGuests ? "Prices are blurred until they log in." : "Prices are visible to everyone."}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
