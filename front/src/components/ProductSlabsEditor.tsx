import { Plus, Trash2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SlabInput, validateSlabList } from "@/lib/slabValidation";

export interface ProductSlab {
  id?: string;
  minQty: number | string;
  maxQty: number | string | null;
  price: number | string;
}

interface ProductSlabsEditorProps {
  slabs: ProductSlab[];
  onChange: (slabs: ProductSlab[]) => void;
}

/**
 * Bulk-price (quantity slab) editor for the product itself. Slabs are saved
 * together with the product (the server replaces the product's slab list), so
 * simple products get the same bulk pricing that variants already have.
 */
export function ProductSlabsEditor({ slabs, onChange }: ProductSlabsEditorProps) {
  const update = (index: number, patch: Partial<ProductSlab>) =>
    onChange(slabs.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const add = () => {
    const last = slabs[slabs.length - 1];
    const nextMin = last && last.maxQty ? Number(last.maxQty) + 1 : (last ? Number(last.minQty) + 1 : 2);
    onChange([...slabs, { minQty: nextMin, maxQty: null, price: "" }]);
  };

  const remove = (index: number) => onChange(slabs.filter((_, i) => i !== index));

  const error = slabs.length > 0 ? validateSlabList(slabs as SlabInput[]) : null;

  return (
    <div className="space-y-4 rounded-lg border p-4 bg-gray-50">
      <div className="flex items-center justify-between border-b pb-2">
        <h2 className="text-xl font-semibold">Bulk Pricing (Quantity Slabs)</h2>
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="mr-1 h-4 w-4" /> Add slab
        </Button>
      </div>

      {slabs.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-white p-4 text-sm text-muted-foreground">
          No bulk pricing. Customers pay the normal price at every quantity.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="hidden grid-cols-[1fr_1fr_1fr_auto] gap-3 px-1 text-xs font-medium text-muted-foreground sm:grid">
            <span>From quantity</span>
            <span>To quantity (blank = no limit)</span>
            <span>Price per unit</span>
            <span className="w-9" />
          </div>
          {slabs.map((slab, index) => (
            <div
              key={slab.id ?? index}
              className="grid grid-cols-1 gap-3 rounded-lg border bg-white p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-center"
            >
              <div>
                <Label className="text-xs sm:hidden">From quantity</Label>
                <Input
                  type="number"
                  min="1"
                  value={slab.minQty}
                  onChange={(e) => update(index, { minQty: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs sm:hidden">To quantity</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="No limit"
                  value={slab.maxQty ?? ""}
                  onChange={(e) => update(index, { maxQty: e.target.value === "" ? null : e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs sm:hidden">Price per unit</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={slab.price}
                  onChange={(e) => update(index, { price: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 hover:bg-red-50"
                onClick={() => remove(index)}
                aria-label="Remove slab"
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3">
        <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-600" />
        <p className="text-sm text-blue-800">
          Example: 1–9 pieces normal price, 10–49 at ₹95, 50+ at ₹90. The price is applied
          automatically in the cart and at checkout. A variant&apos;s own slabs override these.
        </p>
      </div>
    </div>
  );
}
