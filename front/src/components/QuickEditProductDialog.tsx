import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { products } from "@/api/adminService";

type Row = { id: string; label: string; price: string; salePrice: string; quantity: string; original: { price: string; salePrice: string; quantity: string } };

const variantLabel = (v: any): string => {
  const attrs = (v.attributes || [])
    .map((a: any) => a?.attributeValue?.value || a?.value)
    .filter(Boolean)
    .join(" / ");
  return attrs ? `${attrs} (${v.sku})` : v.sku || "Default";
};

const clean = (n: unknown) => (n === null || n === undefined ? "" : String(Number(n)));

interface Props {
  product: any | null;
  onClose: () => void;
  /** called with the product's variants after a successful save, so the list updates without reloading */
  onSaved: (productId: string, variants: Record<string, { price: number; salePrice: number | null; quantity: number }>) => void;
}

/** Quick Edit: MRP, sale price and stock of every variant, without opening the full product form. */
export function QuickEditProductDialog({ product, onClose, onSaved }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (!product) return setRows([]);
    setRows(
      (product.variants || []).map((v: any) => {
        const original = { price: clean(v.price), salePrice: clean(v.salePrice), quantity: clean(v.stock ?? v.quantity ?? 0) };
        return { id: v.id, label: variantLabel(v), ...original, original };
      })
    );
  }, [product]);

  const set = (id: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const save = async () => {
    setError("");
    const changed = rows.filter((r) => r.price !== r.original.price || r.salePrice !== r.original.salePrice || r.quantity !== r.original.quantity);
    if (changed.length === 0) return onClose();

    for (const r of changed) {
      const price = Number(r.price);
      const sale = r.salePrice.trim() === "" ? null : Number(r.salePrice);
      const qty = Number(r.quantity);
      if (!(price > 0)) return setError(`${r.label}: MRP must be more than 0`);
      if (sale !== null && !(sale > 0 && sale < price)) return setError(`${r.label}: sale price must be more than 0 and less than the MRP`);
      if (!Number.isInteger(qty) || qty < 0) return setError(`${r.label}: stock must be a whole number, 0 or more`);
    }

    setSaving(true);
    const done: Record<string, { price: number; salePrice: number | null; quantity: number }> = {};
    try {
      for (const r of changed) {
        const sale = r.salePrice.trim() === "" ? null : Number(r.salePrice);
        await products.updateVariant(r.id, { price: Number(r.price), salePrice: sale, quantity: Number(r.quantity) } as any);
        done[r.id] = { price: Number(r.price), salePrice: sale, quantity: Number(r.quantity) };
      }
      toast.success("Product updated");
      onSaved(product.id, done);
      onClose();
    } catch (e: any) {
      if (Object.keys(done).length) onSaved(product.id, done); // keep the list true to what did save
      setError(e?.response?.data?.message || "Could not save. Some changes may not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Quick Edit</DialogTitle>
          <DialogDescription>{product?.name} · change MRP, sale price and stock.</DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          {rows.length === 0 && <p className="text-sm text-muted-foreground">This product has no variants to edit.</p>}
          {rows.map((r) => (
            <div key={r.id} className="space-y-2 rounded-lg border p-3">
              {rows.length > 1 && <p className="text-sm font-medium">{r.label}</p>}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor={`qe-p-${r.id}`} className="text-xs">MRP (₹)</Label>
                  <Input id={`qe-p-${r.id}`} type="number" min="0" step="0.01" value={r.price} onChange={(e) => set(r.id, { price: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`qe-s-${r.id}`} className="text-xs">Sale price (₹)</Label>
                  <Input id={`qe-s-${r.id}`} type="number" min="0" step="0.01" placeholder="No sale" value={r.salePrice} onChange={(e) => set(r.id, { salePrice: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`qe-q-${r.id}`} className="text-xs">Stock</Label>
                  <Input id={`qe-q-${r.id}`} type="number" min="0" step="1" value={r.quantity} onChange={(e) => set(r.id, { quantity: e.target.value })} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {error && <p className="rounded-md bg-red-50 p-2 text-sm text-red-700">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || rows.length === 0}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
