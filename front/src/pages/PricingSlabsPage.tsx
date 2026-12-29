import { usePermission } from "@/hooks/usePermission";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertTriangle,
  Edit,
  Info,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { pricingSlabs } from "@/api/adminService";
import { useLanguage } from "@/context/LanguageContext";

interface Slab {
  id: string;
  productId: string | null;
  variantId: string | null;
  minQty: number;
  maxQty: number | null;
  price: number | string;
  product?: { id: string; name: string } | null;
  variant?: { id: string; sku: string; product: { id: string; name: string } } | null;
}

interface ProductOption {
  id: string;
  name: string;
  variants: { id: string; sku: string; label: string }[];
}

type Scope = "PRODUCT" | "VARIANT";
type Filter = "all" | "PRODUCT" | "VARIANT";

const inr = (v: number | string) =>
  `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const rangeText = (s: Slab) => (s.maxQty === null ? `${s.minQty}+` : `${s.minQty} – ${s.maxQty}`);

const errorText = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.message || fallback;

const emptyForm = { scope: "PRODUCT" as Scope, productId: "", variantId: "", minQty: "1", maxQty: "", price: "" };

export default function PricingSlabsPage() {
  const { canUpdate } = usePermission("settings");
  const { t } = useLanguage();

  const [slabs, setSlabs] = useState<Slab[]>([]);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  // dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Slab | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // delete
  const [toDelete, setToDelete] = useState<Slab | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      // two requests in total (the old page made up to 50 for the variant list)
      const [slabRes, optionRes] = await Promise.all([pricingSlabs.getAll(), pricingSlabs.getOptions()]);
      setSlabs(Array.isArray(slabRes.data?.data) ? slabRes.data.data : []);
      setOptions(Array.isArray(optionRes.data?.data) ? optionRes.data.data : []);
    } catch (err: any) {
      console.error("Error loading pricing slabs:", err);
      setLoadError(errorText(err, t("pricing_slabs.messages.fetch_error")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const productName = (s: Slab) =>
    s.variantId ? s.variant?.product?.name || "Product" : s.product?.name || "Product";

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return slabs
      .filter((s) => (filter === "all" ? true : filter === "VARIANT" ? !!s.variantId : !s.variantId))
      .filter(
        (s) =>
          !q ||
          productName(s).toLowerCase().includes(q) ||
          (s.variant?.sku || "").toLowerCase().includes(q)
      )
      .sort(
        (a, b) =>
          productName(a).localeCompare(productName(b)) ||
          (a.variant?.sku || "").localeCompare(b.variant?.sku || "") ||
          a.minQty - b.minQty
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slabs, filter, search]);

  const counts = {
    all: slabs.length,
    PRODUCT: slabs.filter((s) => !s.variantId).length,
    VARIANT: slabs.filter((s) => !!s.variantId).length,
  };

  // ---- dialog helpers -------------------------------------------------------------
  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (slab: Slab) => {
    setEditing(slab);
    setForm({
      scope: slab.variantId ? "VARIANT" : "PRODUCT",
      productId: slab.variantId ? slab.variant?.product?.id || "" : slab.productId || "",
      variantId: slab.variantId || "",
      minQty: String(slab.minQty),
      maxQty: slab.maxQty === null ? "" : String(slab.maxQty),
      price: String(Number(slab.price)),
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const selectedProduct = options.find((p) => p.id === form.productId);

  /** Other slabs of the same owner (to warn about overlaps before the server does). */
  const siblings = slabs.filter((s) => {
    if (editing && s.id === editing.id) return false;
    if (form.scope === "VARIANT") return !!form.variantId && s.variantId === form.variantId;
    return !s.variantId && !!form.productId && s.productId === form.productId;
  });

  const validate = (): string | null => {
    const minQty = parseInt(form.minQty, 10);
    const maxQty = form.maxQty.trim() === "" ? null : parseInt(form.maxQty, 10);
    const price = parseFloat(form.price);

    if (!editing) {
      if (!form.productId) return "Please select a product";
      if (form.scope === "VARIANT" && !form.variantId) return "Please select a variant";
    }
    if (!Number.isInteger(minQty) || minQty < 1) return t("pricing_slabs.validation.min_qty_error");
    if (maxQty !== null && (!Number.isInteger(maxQty) || maxQty < minQty))
      return t("pricing_slabs.validation.max_qty_error");
    if (!Number.isFinite(price) || price <= 0) return t("pricing_slabs.validation.price_error");

    const newMax = maxQty === null ? Infinity : maxQty;
    const clash = siblings.find((s) => minQty <= (s.maxQty === null ? Infinity : s.maxQty) && s.minQty <= newMax);
    if (clash) return `This range overlaps an existing slab (${rangeText(clash)}). Change the range or edit that slab.`;
    return null;
  };

  const handleSave = async () => {
    const problem = validate();
    setFormError(problem);
    if (problem) return;

    const payload = {
      minQty: parseInt(form.minQty, 10),
      maxQty: form.maxQty.trim() === "" ? null : parseInt(form.maxQty, 10),
      price: parseFloat(form.price),
    };

    try {
      setSaving(true);
      if (editing) {
        await pricingSlabs.update(editing.id, payload);
        toast.success(t("pricing_slabs.messages.update_success"));
      } else {
        await pricingSlabs.create({
          productId: form.scope === "PRODUCT" ? form.productId : null,
          variantId: form.scope === "VARIANT" ? form.variantId : null,
          ...payload,
        });
        toast.success(t("pricing_slabs.messages.create_success"));
      }
      setDialogOpen(false);
      load();
    } catch (err: any) {
      setFormError(errorText(err, t("pricing_slabs.messages.save_error")));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      setDeleting(true);
      await pricingSlabs.delete(toDelete.id);
      toast.success(t("pricing_slabs.messages.delete_success"));
      setToDelete(null);
      load();
    } catch (err: any) {
      toast.error(errorText(err, t("pricing_slabs.messages.delete_error")));
    } finally {
      setDeleting(false);
    }
  };

  const filterTabs: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "PRODUCT", label: "Product" },
    { key: "VARIANT", label: "Variant" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">
              {t("pricing_slabs.title")}
            </h1>
            <p className="mt-1.5 text-sm text-[#9CA3AF]">{t("pricing_slabs.description")}</p>
          </div>
          {canUpdate && (
<Button onClick={openCreate} disabled={loading || !!loadError} className="self-start sm:self-auto">
            <Plus className="mr-2 h-4 w-4" />
            {t("pricing_slabs.add_button")}
          </Button>
)}
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      {/* How it works */}
      <Card className="rounded-xl border-[#DBEAFE] bg-[#EFF6FF]">
        <CardContent className="flex gap-3 p-4">
          <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#2563EB]" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#1E40AF]">{t("pricing_slabs.info_title")}</p>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-[#1E40AF]">
              <li>{t("pricing_slabs.info_list.1")}</li>
              <li>{t("pricing_slabs.info_list.2")}</li>
              <li>{t("pricing_slabs.info_list.3")}</li>
              <li>{t("pricing_slabs.info_list.4")}</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="flex gap-1 rounded-lg bg-[#F3F4F6] p-1">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors md:flex-none ${
                  filter === tab.key ? "bg-white text-[#1F2937] shadow-sm" : "text-[#6B7280] hover:text-[#1F2937]"
                }`}
              >
                {tab.label} <span className="ml-1 text-xs text-[#9CA3AF]">{counts[tab.key]}</span>
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <Input
              placeholder="Search by product name or SKU..."
              className="border-[#E5E7EB] pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {(search || filter !== "all") && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
            >
              <X className="mr-1 h-4 w-4" /> Clear
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <CardContent className="p-0">
          {loadError ? (
            <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF2F2]">
                <AlertTriangle className="h-7 w-7 text-[#EF4444]" />
              </div>
              <p className="font-semibold text-[#1F2937]">Couldn&apos;t load pricing slabs</p>
              <p className="max-w-sm text-sm text-[#9CA3AF]">{loadError}</p>
              <Button onClick={load}>Try again</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#F9FAFB] hover:bg-[#F9FAFB]">
                  <TableHead className="min-w-[200px] pl-4 sm:pl-6">{t("pricing_slabs.table.product_variant")}</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>{t("pricing_slabs.table.price")}</TableHead>
                  <TableHead className="w-24 pr-4 text-right sm:pr-6">
                    <span className="sr-only">{t("pricing_slabs.table.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={`sk-${i}`}>
                      <TableCell className="pl-4 sm:pl-6"><Skeleton className="h-4 w-48" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                      <TableCell className="pr-4 sm:pr-6"><Skeleton className="ml-auto h-8 w-16" /></TableCell>
                    </TableRow>
                  ))
                ) : rows.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={4} className="py-16">
                      <div className="flex flex-col items-center text-center">
                        <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F4F6]">
                          <Layers className="h-7 w-7 text-[#9CA3AF]" />
                        </div>
                        <p className="font-medium text-[#1F2937]">
                          {slabs.length === 0 ? t("pricing_slabs.no_slabs") : "No slabs match your filters"}
                        </p>
                        {slabs.length === 0 && (
                          <>
                            <p className="mt-1 max-w-sm text-sm text-[#9CA3AF]">{t("pricing_slabs.create_first")}</p>
                            {canUpdate && (
<Button className="mt-4" onClick={openCreate}>
                              <Plus className="mr-2 h-4 w-4" />
                              {t("pricing_slabs.add_button")}
                            </Button>
)}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((slab) => {
                    const pid = slab.variantId ? slab.variant?.product?.id : slab.productId;
                    return (
                      <TableRow key={slab.id} className="hover:bg-[#F3F7F6]">
                        <TableCell className="pl-4 sm:pl-6">
                          <div className="flex min-w-0 flex-col gap-1">
                            {pid ? (
                              <Link
                                to={`/products/edit/${pid}`}
                                className="truncate font-medium text-[#1F2937] hover:text-[#2E7D32] hover:underline"
                              >
                                {productName(slab)}
                              </Link>
                            ) : (
                              <span className="truncate font-medium text-[#1F2937]">{productName(slab)}</span>
                            )}
                            <div className="flex items-center gap-2">
                              {slab.variantId ? (
                                <Badge className="border-[#E9D5FF] bg-[#FAF5FF] text-[#7E22CE]">
                                  {t("pricing_slabs.variant")}
                                </Badge>
                              ) : (
                                <Badge className="border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]">
                                  {t("pricing_slabs.product")}
                                </Badge>
                              )}
                              {slab.variant?.sku && (
                                <span className="truncate text-xs text-[#9CA3AF]">{slab.variant.sku}</span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-medium text-[#1F2937]">
                          {rangeText(slab)} <span className="text-xs font-normal text-[#9CA3AF]">pcs</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-semibold text-[#2E7D32]">
                          {inr(slab.price)} <span className="text-xs font-normal text-[#9CA3AF]">/ unit</span>
                        </TableCell>
                        <TableCell className="pr-4 text-right sm:pr-6">
                          <div className="flex justify-end gap-1">
                            {canUpdate && (
<Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(slab)} aria-label="Edit slab">
                              <Edit className="h-4 w-4 text-[#4B5563]" />
                            </Button>
)}
                            {canUpdate && (
<Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-[#FEF2F2]"
                              onClick={() => setToDelete(slab)}
                              aria-label="Delete slab"
                            >
                              <Trash2 className="h-4 w-4 text-[#EF4444]" />
                            </Button>
)}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create / edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !saving && setDialogOpen(open)}>
        <DialogContent className="max-w-lg border-[#E5E7EB] bg-white p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("pricing_slabs.dialog.edit_title") : t("pricing_slabs.dialog.create_title")}
            </DialogTitle>
            <DialogDescription>{t("pricing_slabs.dialog.description")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* What the slab belongs to (fixed when editing) */}
            {editing ? (
              <div className="rounded-lg bg-[#F3F7F6] p-3 text-sm">
                <p className="font-medium text-[#1F2937]">{productName(editing)}</p>
                <p className="text-xs text-[#6B7280]">
                  {editing.variantId ? `Variant slab · ${editing.variant?.sku}` : "Product slab · applies to all variants"}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F3F4F6] p-1">
                  {(["PRODUCT", "VARIANT"] as Scope[]).map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => setForm({ ...form, scope, variantId: "" })}
                      className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                        form.scope === scope ? "bg-white text-[#1F2937] shadow-sm" : "text-[#6B7280]"
                      }`}
                    >
                      {scope === "PRODUCT" ? "Whole product" : "One variant"}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="slab-product">Product</Label>
                  <select
                    id="slab-product"
                    value={form.productId}
                    onChange={(e) => setForm({ ...form, productId: e.target.value, variantId: "" })}
                    className="h-10 w-full rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-primary focus:outline-none"
                  >
                    <option value="">Select a product…</option>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {form.scope === "VARIANT" && (
                  <div className="space-y-2">
                    <Label htmlFor="slab-variant">Variant</Label>
                    <select
                      id="slab-variant"
                      value={form.variantId}
                      disabled={!selectedProduct}
                      onChange={(e) => setForm({ ...form, variantId: e.target.value })}
                      className="h-10 w-full rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                    >
                      <option value="">
                        {selectedProduct ? "Select a variant…" : "Pick a product first"}
                      </option>
                      {selectedProduct?.variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    {selectedProduct && selectedProduct.variants.length === 0 && (
                      <p className="text-xs text-[#D97706]">{t("pricing_slabs.form.no_variants")}</p>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="slab-min">{t("pricing_slabs.form.min_qty_label")}</Label>
                <Input
                  id="slab-min"
                  type="number"
                  min="1"
                  inputMode="numeric"
                  value={form.minQty}
                  onChange={(e) => setForm({ ...form, minQty: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="slab-max">{t("pricing_slabs.form.max_qty_label")}</Label>
                <Input
                  id="slab-max"
                  type="number"
                  min="1"
                  inputMode="numeric"
                  placeholder="No limit"
                  value={form.maxQty}
                  onChange={(e) => setForm({ ...form, maxQty: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="slab-price">{t("pricing_slabs.form.price_label")} per unit</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#6B7280]">₹</span>
                <Input
                  id="slab-price"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className="pl-7"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
            </div>

            {siblings.length > 0 && (
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <p className="mb-1.5 text-xs font-medium text-[#6B7280]">Existing slabs for this {form.scope === "VARIANT" ? "variant" : "product"}</p>
                <div className="flex flex-wrap gap-2">
                  {[...siblings]
                    .sort((a, b) => a.minQty - b.minQty)
                    .map((s) => (
                      <Badge key={s.id} className="border-[#E5E7EB] bg-white text-[#4B5563]">
                        {rangeText(s)} → {inr(s.price)}
                      </Badge>
                    ))}
                </div>
              </div>
            )}

            {formError && (
              <div className="flex gap-2 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}
          </div>

          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              {t("pricing_slabs.actions.cancel")}
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editing ? t("pricing_slabs.actions.update_slab") : t("pricing_slabs.actions.create_slab")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!toDelete} onOpenChange={(open) => !deleting && !open && setToDelete(null)}>
        <DialogContent className="max-w-md border-[#E5E7EB] bg-white">
          <DialogHeader>
            <DialogTitle>Delete this slab?</DialogTitle>
            <DialogDescription>
              {toDelete
                ? `${productName(toDelete)} · ${rangeText(toDelete)} pcs at ${inr(toDelete.price)}. ${t("pricing_slabs.messages.delete_confirm")}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>
              {t("pricing_slabs.actions.cancel")}
            </Button>
            <Button className="bg-[#EF4444] text-white hover:bg-[#DC2626]" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
