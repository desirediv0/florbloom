import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface PickerProduct { id: string; name: string; image: string | null; isActive: boolean; categories: string[] }

export const CHECKBOX = "h-4 w-4 flex-shrink-0 accent-[#6B46A8]";
export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const countOf = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;

const NONE_YET = "none-yet";

interface Props<T extends PickerProduct> {
  products: T[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** What the product has now, shown under its name. Empty when it has nothing. */
  describe: (product: T) => string;
  noneLabel: string;
}

/** Step 1 of the pages that set something for one or many products: search, filter and tick them. */
export default function ProductPicker<T extends PickerProduct>({ products, selected, onChange, describe, noneLabel }: Props<T>) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const categories = useMemo(() => [...new Set(products.flatMap((p) => p.categories))].sort(), [products]);

  const query = search.trim().toLowerCase();
  const shown = products.filter(
    (p) => p.name.toLowerCase().includes(query) && (!category || (category === NONE_YET ? !describe(p) : p.categories.includes(category)))
  );
  const ids = shown.map((p) => p.id);
  const allShownSelected = ids.length > 0 && ids.every((id) => selected.includes(id));

  return (
    <Card className="lg:col-span-3">
      <CardHeader><CardTitle className="text-lg">1. Choose products</CardTitle></CardHeader>
      <CardContent>
        <div className="mb-3 flex flex-wrap gap-3">
          <Input className="min-w-[180px] flex-1" aria-label="Search products" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" aria-label="Filter products" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
            <option value={NONE_YET}>{noneLabel}</option>
          </select>
        </div>
        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-600">No products match.</p>
        ) : (
          <>
            <label className="flex cursor-pointer items-center gap-3 border-b py-2.5 text-sm font-medium">
              <input
                type="checkbox"
                className={CHECKBOX}
                checked={allShownSelected}
                onChange={() => onChange(allShownSelected ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])])}
              />
              Select all {shown.length}
            </label>
            <ul className="max-h-[60vh] overflow-y-auto">
              {shown.map((p) => (
                <li key={p.id} className="border-b last:border-0">
                  <label className="flex cursor-pointer items-start gap-3 py-2.5">
                    <input type="checkbox" className={`${CHECKBOX} mt-0.5`} checked={selected.includes(p.id)} onChange={() => onChange(toggle(selected, p.id))} />
                    <span className="min-w-0 text-sm">
                      <span className="block font-medium text-gray-800">
                        {p.name}{!p.isActive && <span className="font-normal text-gray-600"> (hidden)</span>}
                      </span>
                      <span className="block text-gray-600">{describe(p) || noneLabel}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
