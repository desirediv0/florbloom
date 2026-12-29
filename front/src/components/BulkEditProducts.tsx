import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Save, Search, RotateCcw, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { products } from "@/api/adminService";
import { extractApiError } from "@/utils/bulkProductUtils";

/* eslint-disable @typescript-eslint/no-explicit-any */

const PAGE_SIZE = 25;

type ProductFields = {
  name: string;
  brandId: string;
  isActive: boolean;
  featured: boolean;
  visibility: "PUBLIC" | "SECRET" | "ADDON";
};

type VariantFields = { price: string; salePrice: string; quantity: string };

type EditVariant = VariantFields & { id: string; label: string; original: VariantFields };

type EditRow = ProductFields & {
  id: string;
  image?: string;
  categoryName: string;
  productType: string[];
  original: ProductFields;
  variants: EditVariant[];
  status?: { ok: boolean; message?: string };
};

const num = (n: unknown) => (n === null || n === undefined || n === "" ? "" : String(Number(n)));

const variantLabel = (v: any): string => {
  const attrs = (v.attributes || [])
    .map((a: any) => a?.attributeValue?.value || a?.value)
    .filter(Boolean)
    .join(" / ");
  return attrs || "Default";
};

function toRow(p: any): EditRow {
  const fields: ProductFields = {
    name: p.name || "",
    brandId: p.brandId || "",
    isActive: !!p.isActive,
    featured: !!p.featured,
    visibility: ["SECRET", "ADDON"].includes(p.visibility) ? p.visibility : "PUBLIC",
  };
  return {
    id: p.id,
    image: p.images?.[0]?.url || p.variants?.find((v: any) => v.images?.length)?.images?.[0]?.url,
    categoryName: p.primaryCategory?.name || p.categories?.[0]?.name || "—",
    productType: Array.isArray(p.productType) ? p.productType : [],
    ...fields,
    original: fields,
    variants: (p.variants || []).map((v: any) => {
      const original = {
        price: num(v.price),
        salePrice: num(v.salePrice),
        quantity: num(v.quantity ?? v.stock ?? 0),
      };
      return { id: v.id, label: variantLabel(v), ...original, original };
    }),
  };
}

const productChanged = (r: EditRow) =>
  (Object.keys(r.original) as (keyof ProductFields)[]).some((k) => r[k] !== r.original[k]);

const variantChanged = (v: EditVariant) =>
  v.price !== v.original.price || v.salePrice !== v.original.salePrice || v.quantity !== v.original.quantity;

const rowChanged = (r: EditRow) => productChanged(r) || r.variants.some(variantChanged);

function validateRow(r: EditRow): string | null {
  if (!r.name.trim()) return "Name can't be empty";
  for (const v of r.variants.filter(variantChanged)) {
    const price = Number(v.price);
    const sale = v.salePrice.trim() === "" ? null : Number(v.salePrice);
    const qty = Number(v.quantity);
    const tag = r.variants.length > 1 ? `${v.label}: ` : "";
    if (!(price > 0)) return `${tag}MRP must be more than 0`;
    if (sale !== null && !(sale > 0 && sale < price)) return `${tag}sale price must be more than 0 and less than the MRP`;
    if (!Number.isInteger(qty) || qty < 0) return `${tag}stock must be a whole number, 0 or more`;
  }
  return null;
}

interface Props {
  allCategories: { id: string; name: string }[];
  brandsList: { id: string; name: string }[];
}

export default function BulkEditProducts({ allCategories, brandsList }: Props) {
  const [rows, setRows] = useState<EditRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [stockValue, setStockValue] = useState("");
  const [pricePercent, setPricePercent] = useState("");

  const dirtyCount = useMemo(() => rows.filter(rowChanged).length, [rows]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: PAGE_SIZE, search, category };
      if (status) params.isActive = status;
      const res = await products.getProducts(params);
      const list = res.data?.data?.products || [];
      setRows(list.map(toRow));
      setTotal(res.data?.data?.pagination?.total ?? list.length);
      setSelected(new Set());
    } catch (e) {
      toast.error(`Could not load products: ${extractApiError(e)}`);
    } finally {
      setLoading(false);
    }
  }, [page, search, category, status]);

  useEffect(() => {
    load();
  }, [load]);

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!dirtyCount) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirtyCount]);

  const guardDiscard = (fn: () => void) => {
    if (dirtyCount && !window.confirm(`You have ${dirtyCount} unsaved product(s). Discard the changes?`)) return;
    fn();
  };

  const patchRow = (id: string, patch: Partial<EditRow>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch, status: undefined } : r)));

  const patchVariant = (rowId: string, vId: string, patch: Partial<VariantFields>) =>
    setRows((rs) =>
      rs.map((r) =>
        r.id === rowId
          ? { ...r, status: undefined, variants: r.variants.map((v) => (v.id === vId ? { ...v, ...patch } : v)) }
          : r
      )
    );

  /* ---------- actions on selected rows ---------- */
  const applyToSelected = (fn: (r: EditRow) => EditRow) => {
    if (selected.size === 0) return toast.error("Select products first (tick the boxes on the left)");
    setRows((rs) => rs.map((r) => (selected.has(r.id) ? { ...fn(r), status: undefined } : r)));
  };

  const applyStock = () => {
    const q = Number(stockValue);
    if (stockValue === "" || !Number.isInteger(q) || q < 0) return toast.error("Enter a whole number, 0 or more");
    applyToSelected((r) => ({ ...r, variants: r.variants.map((v) => ({ ...v, quantity: String(q) })) }));
  };

  const applyPrice = () => {
    const pct = Number(pricePercent);
    if (pricePercent === "" || !Number.isFinite(pct) || pct <= -100) return toast.error("Enter a percentage, e.g. 10 or -5");
    const f = (s: string) => (s === "" ? "" : String(Math.round(Number(s) * (1 + pct / 100) * 100) / 100));
    applyToSelected((r) => ({
      ...r,
      variants: r.variants.map((v) => ({ ...v, price: f(v.price), salePrice: f(v.salePrice) })),
    }));
  };

  /* ---------- save ---------- */
  const saveAll = async () => {
    const changed = rows.filter(rowChanged);
    if (changed.length === 0) return;

    const invalid = changed.map((r) => ({ r, err: validateRow(r) })).filter((x) => x.err);
    if (invalid.length) {
      setRows((rs) =>
        rs.map((r) => {
          const bad = invalid.find((x) => x.r.id === r.id);
          return bad ? { ...r, status: { ok: false, message: bad.err! } } : r;
        })
      );
      toast.error(`Fix ${invalid.length} product(s) marked in red`);
      return;
    }

    setSaving(true);
    setProgress({ current: 0, total: changed.length });
    let okCount = 0;

    for (let i = 0; i < changed.length; i++) {
      const r = changed[i];
      let result: EditRow["status"];
      let saved: EditRow = r;
      try {
        if (productChanged(r)) {
          const productType = r.featured
            ? Array.from(new Set([...r.productType, "featured"]))
            : r.productType.filter((t) => t !== "featured");
          await products.updateProduct(r.id, {
            name: r.name.trim(),
            brandId: r.brandId,
            isActive: String(r.isActive),
            featured: String(r.featured),
            visibility: r.visibility,
            productType,
          } as never);
          const fields: ProductFields = {
            name: r.name.trim(),
            brandId: r.brandId,
            isActive: r.isActive,
            featured: r.featured,
            visibility: r.visibility,
          };
          saved = { ...saved, ...fields, productType, original: fields };
        }
        const variants = [...saved.variants];
        for (let j = 0; j < variants.length; j++) {
          const v = variants[j];
          if (!variantChanged(v)) continue;
          const sale = v.salePrice.trim() === "" ? null : Number(v.salePrice);
          await products.updateVariant(v.id, {
            price: Number(v.price),
            salePrice: sale,
            quantity: Number(v.quantity),
          } as never);
          variants[j] = { ...v, original: { price: v.price, salePrice: v.salePrice, quantity: v.quantity } };
          saved = { ...saved, variants: [...variants] };
        }
        result = { ok: true };
        okCount++;
      } catch (e) {
        result = { ok: false, message: extractApiError(e) };
      }
      const final = { ...saved, status: result };
      setRows((rs) => rs.map((x) => (x.id === r.id ? final : x)));
      setProgress({ current: i + 1, total: changed.length });
    }

    setSaving(false);
    if (okCount === changed.length) toast.success(`${okCount} product(s) updated`);
    else toast.error(`${changed.length - okCount} of ${changed.length} product(s) could not be saved. See the red rows.`);
  };

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <form
            className="flex gap-2 flex-1 min-w-[220px]"
            onSubmit={(e) => {
              e.preventDefault();
              guardDiscard(() => {
                setPage(1);
                setSearch(searchInput.trim());
              });
            }}
          >
            <Input placeholder="Search products by name…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" />
            </Button>
          </form>
          <select
            className="h-9 rounded-md border px-3 text-sm"
            value={category}
            onChange={(e) => guardDiscard(() => { setPage(1); setCategory(e.target.value); })}
          >
            <option value="">All categories</option>
            {allCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border px-3 text-sm"
            value={status}
            onChange={(e) => guardDiscard(() => { setPage(1); setStatus(e.target.value as any); })}
          >
            <option value="">Active & inactive</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </select>
        </CardContent>
      </Card>

      {/* Actions for selected */}
      <Card className="border-blue-100 bg-blue-50/40">
        <CardContent className="p-4 space-y-3">
          <p className="text-sm font-medium">
            Change many at once{" "}
            <span className="text-muted-foreground font-normal">
              ({selected.size} selected). Changes show in the table; nothing is saved until you click Save.
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => applyToSelected((r) => ({ ...r, isActive: true }))}>Set active</Button>
            <Button size="sm" variant="outline" onClick={() => applyToSelected((r) => ({ ...r, isActive: false }))}>Set inactive</Button>
            <Button size="sm" variant="outline" onClick={() => applyToSelected((r) => ({ ...r, featured: true }))}>Mark featured</Button>
            <Button size="sm" variant="outline" onClick={() => applyToSelected((r) => ({ ...r, featured: false }))}>Remove featured</Button>
            <span className="mx-1 h-6 w-px bg-gray-200" />
            <Input className="h-8 w-24" type="number" min="0" placeholder="Stock" value={stockValue} onChange={(e) => setStockValue(e.target.value)} />
            <Button size="sm" variant="outline" onClick={applyStock}>Set stock</Button>
            <span className="mx-1 h-6 w-px bg-gray-200" />
            <Input className="h-8 w-24" type="number" placeholder="% e.g. 10" value={pricePercent} onChange={(e) => setPricePercent(e.target.value)} />
            <Button size="sm" variant="outline" onClick={applyPrice}>Change prices by %</Button>
          </div>
        </CardContent>
      </Card>

      {/* Save bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-lg border bg-white p-3 shadow-sm">
        <span className="text-sm">
          {dirtyCount ? <strong>{dirtyCount} product(s) changed</strong> : <span className="text-muted-foreground">No unsaved changes</span>}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={!dirtyCount || saving} onClick={() => guardDiscard(load)}>
            <RotateCcw className="h-4 w-4 mr-1" />Discard
          </Button>
          <Button size="sm" className="bg-[#2E7D32] hover:bg-[#1B5E20]" disabled={!dirtyCount || saving} onClick={saveAll}>
            {saving ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving {progress.current}/{progress.total}</>
            ) : (
              <><Save className="h-4 w-4 mr-2" />Save {dirtyCount || ""} change(s)</>
            )}
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-600">
            <tr>
              <th className="p-3 w-8">
                <Checkbox
                  checked={allOnPageSelected}
                  onCheckedChange={(c) => setSelected(c ? new Set(rows.map((r) => r.id)) : new Set())}
                />
              </th>
              <th className="p-3 min-w-[240px]">Product</th>
              <th className="p-3">Brand</th>
              <th className="p-3">Visibility</th>
              <th className="p-3 text-center">Active</th>
              <th className="p-3 text-center">Featured</th>
              <th className="p-3 min-w-[330px]">Variant · MRP · Sale price · Stock</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-10 text-center"><Loader2 className="h-5 w-5 animate-spin inline" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="p-10 text-center text-muted-foreground">No products found</td></tr>
            ) : (
              rows.map((r) => {
                const changed = rowChanged(r);
                const bg = r.status && !r.status.ok ? "bg-red-50" : r.status?.ok ? "bg-green-50/60" : changed ? "bg-amber-50/60" : "";
                return (
                  <tr key={r.id} className={`border-t align-top ${bg}`}>
                    <td className="p-3">
                      <Checkbox
                        checked={selected.has(r.id)}
                        onCheckedChange={(c) => {
                          const next = new Set(selected);
                          if (c) next.add(r.id); else next.delete(r.id);
                          setSelected(next);
                        }}
                      />
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        {r.image ? (
                          <img src={r.image} alt="" className="h-10 w-10 rounded object-cover border shrink-0" />
                        ) : (
                          <div className="h-10 w-10 rounded bg-gray-100 shrink-0" />
                        )}
                        <div className="flex-1 space-y-1">
                          <Input className="h-8" value={r.name} onChange={(e) => patchRow(r.id, { name: e.target.value })} />
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{r.categoryName}</span>
                            <Link to={`/products/edit/${r.id}`} target="_blank" className="inline-flex items-center gap-0.5 hover:underline">
                              Full edit <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                          {r.status && (
                            <p className={`flex items-center gap-1 text-xs ${r.status.ok ? "text-green-700" : "text-red-700"}`}>
                              {r.status.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                              {r.status.ok ? "Saved" : r.status.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <select className="h-8 rounded-md border px-2 text-sm max-w-[140px]" value={r.brandId} onChange={(e) => patchRow(r.id, { brandId: e.target.value })}>
                        <option value="">No brand</option>
                        {brandsList.map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <select className="h-8 rounded-md border px-2 text-sm" value={r.visibility} onChange={(e) => patchRow(r.id, { visibility: e.target.value as any })}>
                        <option value="PUBLIC">Public</option>
                        <option value="SECRET">Private</option>
                        <option value="ADDON">Add-on only</option>
                      </select>
                    </td>
                    <td className="p-3 text-center">
                      <Switch checked={r.isActive} onCheckedChange={(c) => patchRow(r.id, { isActive: c })} />
                    </td>
                    <td className="p-3 text-center">
                      <Checkbox checked={r.featured} onCheckedChange={(c) => patchRow(r.id, { featured: !!c })} />
                    </td>
                    <td className="p-3">
                      <div className="space-y-1.5">
                        {r.variants.length === 0 && <span className="text-xs text-muted-foreground">No variants</span>}
                        {r.variants.map((v) => (
                          <div key={v.id} className="grid grid-cols-[1fr_80px_80px_64px] items-center gap-1.5">
                            <span className="text-xs truncate" title={v.label}>{v.label}</span>
                            <Input className="h-8 px-2" type="number" min="0" step="0.01" title="MRP" value={v.price}
                              onChange={(e) => patchVariant(r.id, v.id, { price: e.target.value })} />
                            <Input className="h-8 px-2" type="number" min="0" step="0.01" title="Sale price" placeholder="No sale" value={v.salePrice}
                              onChange={(e) => patchVariant(r.id, v.id, { salePrice: e.target.value })} />
                            <Input className="h-8 px-2" type="number" min="0" step="1" title="Stock" value={v.quantity}
                              onChange={(e) => patchVariant(r.id, v.id, { quantity: e.target.value })} />
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{total} product(s) · page {page} of {pages}</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => guardDiscard(() => setPage(page - 1))}>Previous</Button>
          <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => guardDiscard(() => setPage(page + 1))}>Next</Button>
        </div>
      </div>
    </div>
  );
}
