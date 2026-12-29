import { usePermission } from "@/hooks/usePermission";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Minus,
  PackageOpen,
  Pencil,
  Plus,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { moq } from "@/api/adminService";
import { useLanguage } from "@/context/LanguageContext";

interface MoqRule {
  id: string;
  scope: "GLOBAL" | "PRODUCT" | "VARIANT";
  minQuantity: number;
  isActive: boolean;
  product?: { id: string; name: string } | null;
  variant?: { id: string; sku: string; product: { id: string; name: string } } | null;
}

const PRESETS = [2, 5, 10, 25, 50];

const errorText = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.message || fallback;

export default function MOQSettingsPage() {
  const { canUpdate } = usePermission("settings");
  const { t } = useLanguage();

  // Global MOQ (what is saved on the server vs. what is being edited)
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState({ isActive: false, minQuantity: 1 });
  const [isActive, setIsActive] = useState(false);
  const [minQuantity, setMinQuantity] = useState<number | "">(1);

  // Product / variant overrides
  const [rules, setRules] = useState<MoqRule[]>([]);
  const [rulesError, setRulesError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      setRulesError(null);

      const [globalRes, allRes] = await Promise.allSettled([moq.getGlobalMOQ(), moq.getAll()]);

      if (globalRes.status === "fulfilled" && globalRes.value.data?.success) {
        const g = globalRes.value.data.data;
        const next = g ? { isActive: !!g.isActive, minQuantity: g.minQuantity } : { isActive: false, minQuantity: 1 };
        setSaved(next);
        setIsActive(next.isActive);
        setMinQuantity(next.minQuantity);
      } else {
        const reason = globalRes.status === "rejected" ? globalRes.reason : null;
        setLoadError(errorText(reason, "Failed to load MOQ settings"));
      }

      if (allRes.status === "fulfilled" && allRes.value.data?.success) {
        setRules((allRes.value.data.data || []).filter((r: MoqRule) => r.scope !== "GLOBAL"));
      } else {
        const reason = allRes.status === "rejected" ? allRes.reason : null;
        setRulesError(errorText(reason, "Failed to load product / variant rules"));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const qty = typeof minQuantity === "number" ? minQuantity : 0;
  const dirty = isActive !== saved.isActive || (isActive && qty !== saved.minQuantity);
  const invalid = isActive && (!Number.isInteger(qty) || qty < 1);

  const handleSave = async () => {
    if (invalid) {
      toast.error(t("moq_settings.messages.validation_error"));
      return;
    }
    try {
      setSaving(true);
      const response = await moq.setGlobalMOQ({
        minQuantity: isActive ? qty : saved.minQuantity || 1,
        isActive,
      });
      if (response.data?.success) {
        toast.success(t("moq_settings.messages.save_success"));
        setSaved({ isActive, minQuantity: isActive ? qty : saved.minQuantity || 1 });
      } else {
        toast.error(response.data?.message || t("moq_settings.messages.save_error"));
      }
    } catch (err: any) {
      toast.error(errorText(err, t("moq_settings.messages.save_error")));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setIsActive(saved.isActive);
    setMinQuantity(saved.minQuantity);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">
            {t("moq_settings.title")}
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">{t("moq_settings.description")}</p>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      {loadError ? (
        <Card className="rounded-xl border-[#FEE2E2]">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF2F2]">
              <AlertTriangle className="h-7 w-7 text-[#EF4444]" />
            </div>
            <p className="font-semibold text-[#1F2937]">Couldn&apos;t load MOQ settings</p>
            <p className="max-w-sm text-sm text-[#9CA3AF]">{loadError}</p>
            <Button onClick={load}>Try again</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Global MOQ */}
          <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings className="h-5 w-5 text-[#2E7D32]" />
                {t("moq_settings.card_title")}
              </CardTitle>
              <CardDescription>{t("moq_settings.card_desc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between gap-4 rounded-lg border border-[#E5E7EB] p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="moq-enabled" className="text-base font-medium">
                    {t("moq_settings.enable")}
                  </Label>
                  <p className="text-sm text-muted-foreground">{t("moq_settings.enable_desc")}</p>
                </div>
                <Switch id="moq-enabled" checked={isActive} onCheckedChange={setIsActive} />
              </div>

              {isActive && (
                <div className="space-y-3">
                  <Label htmlFor="min-quantity">
                    {t("moq_settings.min_qty_label")} <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Decrease"
                      onClick={() => setMinQuantity(Math.max(1, qty - 1))}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <Input
                      id="min-quantity"
                      type="number"
                      min="1"
                      inputMode="numeric"
                      value={minQuantity}
                      onChange={(e) => {
                        const v = e.target.value;
                        setMinQuantity(v === "" ? "" : Math.max(0, parseInt(v, 10) || 0));
                      }}
                      className={`w-28 text-center ${invalid ? "border-red-400" : ""}`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Increase"
                      onClick={() => setMinQuantity(qty + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setMinQuantity(p)}
                        className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                          qty === p
                            ? "border-[#4CAF50] bg-[#E8F5E9] text-[#2E7D32]"
                            : "border-[#E5E7EB] text-[#4B5563] hover:bg-[#F3F7F6]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  {invalid ? (
                    <p className="text-sm text-red-600">{t("moq_settings.messages.validation_error")}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("moq_settings.min_qty_desc")}</p>
                  )}
                </div>
              )}

              {/* Status */}
              <div
                className={`flex items-center gap-2 rounded-lg p-3 ${
                  isActive ? "bg-[#ECFDF5]" : "bg-[#F3F4F6]"
                }`}
              >
                {isActive ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-green-600" />
                    <span className="text-sm font-medium text-[#166534]">
                      {t("moq_settings.status.active")} {qty || "—"}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-5 w-5 flex-shrink-0 text-gray-500" />
                    <span className="text-sm font-medium text-muted-foreground">
                      {t("moq_settings.status.disabled")}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  {dirty ? "You have unsaved changes." : "Everything is saved."}
                </p>
                <div className="flex gap-3">
                  {canUpdate && (
<Button variant="outline" onClick={handleReset} disabled={saving || !dirty}>
                    {t("moq_settings.reset")}
                  </Button>
)}
                  {canUpdate && (
<Button onClick={handleSave} disabled={saving || !dirty || invalid}>
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t("moq_settings.saving")}
                      </>
                    ) : (
                      t("moq_settings.save_button")
                    )}
                  </Button>
)}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* How it is applied */}
          <Card className="rounded-xl border-[#DBEAFE] bg-[#EFF6FF]">
            <CardContent className="space-y-3 p-4">
              <p className="text-sm font-medium text-[#1E40AF]">{t("moq_settings.info_title")}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge className="border-[#BFDBFE] bg-white text-[#1E40AF]">Variant MOQ</Badge>
                <ArrowRight className="h-4 w-4 text-[#60A5FA]" />
                <Badge className="border-[#BFDBFE] bg-white text-[#1E40AF]">Product MOQ</Badge>
                <ArrowRight className="h-4 w-4 text-[#60A5FA]" />
                <Badge className="border-[#BFDBFE] bg-white text-[#1E40AF]">Global MOQ</Badge>
                <ArrowRight className="h-4 w-4 text-[#60A5FA]" />
                <Badge className="border-[#BFDBFE] bg-white text-[#1E40AF]">1 (no limit)</Badge>
              </div>
              <ul className="list-inside list-disc space-y-1 text-sm text-[#1E40AF]">
                <li>{t("moq_settings.info_list.1")}</li>
                <li>{t("moq_settings.info_list.2")}</li>
                <li>{t("moq_settings.info_list.3")}</li>
              </ul>
              <p className="text-xs text-[#3B82F6]">
                The first rule that is switched on wins. It is enforced in the cart and at checkout.
              </p>
            </CardContent>
          </Card>

          {/* Overrides */}
          <Card className="overflow-hidden rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <CardHeader>
              <CardTitle className="text-lg">Product &amp; variant overrides</CardTitle>
              <CardDescription>
                Products or variants with their own minimum. Set these inside each product&apos;s MOQ section.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {rulesError ? (
                <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
                  <p className="text-sm text-[#9CA3AF]">{rulesError}</p>
                  <Button variant="outline" onClick={load}>
                    Try again
                  </Button>
                </div>
              ) : rules.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-12 text-center">
                  <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F4F6]">
                    <PackageOpen className="h-7 w-7 text-[#9CA3AF]" />
                  </div>
                  <p className="font-medium text-[#1F2937]">No product-specific MOQ yet</p>
                  <p className="mt-1 max-w-sm text-sm text-[#9CA3AF]">
                    Every product follows the global rule above until you set its own minimum.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F9FAFB] hover:bg-[#F9FAFB]">
                      <TableHead className="pl-4 sm:pl-6">Applies to</TableHead>
                      <TableHead>Minimum</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-16 pr-4 text-right sm:pr-6">
                        <span className="sr-only">Edit</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rules.map((rule) => {
                      const productId = rule.product?.id || rule.variant?.product?.id;
                      const name =
                        rule.scope === "VARIANT"
                          ? `${rule.variant?.product?.name || "Product"} — ${rule.variant?.sku || "variant"}`
                          : rule.product?.name || "Product";
                      return (
                        <TableRow key={rule.id} className="hover:bg-[#F3F7F6]">
                          <TableCell className="pl-4 sm:pl-6">
                            <div className="flex min-w-0 items-center gap-2">
                              <Badge
                                className={
                                  rule.scope === "VARIANT"
                                    ? "border-[#E9D5FF] bg-[#FAF5FF] text-[#7E22CE]"
                                    : "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                                }
                              >
                                {rule.scope === "VARIANT" ? "Variant" : "Product"}
                              </Badge>
                              <span className="truncate font-medium text-[#1F2937]">{name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium text-[#1F2937]">{rule.minQuantity}+</TableCell>
                          <TableCell>
                            {rule.isActive ? (
                              <Badge className="border-[#D1FAE5] bg-[#ECFDF5] text-[#16A34A]">Active</Badge>
                            ) : (
                              <Badge className="border-[#E5E7EB] bg-[#F3F4F6] text-[#6B7280]">Off</Badge>
                            )}
                          </TableCell>
                          <TableCell className="pr-4 text-right sm:pr-6">
                            {productId && (
                              <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                                <Link to={`/products/edit/${productId}`} aria-label="Edit product">
                                  <Pencil className="h-4 w-4" />
                                </Link>
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
