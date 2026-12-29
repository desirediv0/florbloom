import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Gift, Loader2, Plus } from "lucide-react";
import { addOns as addOnsApi } from "@/api/adminService";
import ProductPicker, { CHECKBOX, countOf, toggle, type PickerProduct } from "@/components/ProductPicker";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AddOn { id: string; name: string; image: string | null; isActive: boolean; price: number; stock: number }
interface Product extends PickerProduct { addOnIds: string[] }
interface Data { addOns: AddOn[]; products: Product[]; max: number }


export default function AddOnsPage() {
  const { canCreate, canUpdate } = usePermission("products");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  // Ticked add-ons in display order. Null until the admin changes something.
  const [draft, setDraft] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await addOnsApi.get();
      setData(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (failed && !data) {
    return (
      <div className="py-20 text-center">
        <p className="mb-4 text-sm text-gray-600">Could not load add-ons.</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const chosen = data.products.filter((p) => selected.includes(p.id));
  const sameForAll = chosen.every((p) => p.addOnIds.join() === chosen[0].addOnIds.join());
  const ticked = draft ?? (chosen.length && sameForAll ? chosen[0].addOnIds : []);
  const nameOf = (id: string) => data.addOns.find((a) => a.id === id)?.name;
  const count = countOf(chosen.length);

  const save = async () => {
    setSaving(true);
    try {
      const res = await addOnsApi.set(chosen.map((p) => p.id), ticked);
      toast.success(res.data.message);
      setSelected([]);
      setDraft(null);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800">Add-ons</h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-600">
            Small extras such as chocolates or candles. Customers see the ones you choose on the product page, in the popup after Add to Bag, and in their bag.
          </p>
        </div>
        {canCreate && <Button asChild><Link to="/products/new?visibility=ADDON"><Plus className="mr-2 h-4 w-4" /> New add-on</Link></Button>}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <ProductPicker
          products={data.products}
          selected={selected}
          onChange={setSelected}
          describe={(p) => p.addOnIds.map(nameOf).join(", ")}
          noneLabel="No add-ons"
        />

        <Card className="lg:sticky lg:top-6 lg:col-span-2">
          <CardHeader><CardTitle className="text-lg">2. Tick their add-ons</CardTitle></CardHeader>
          <CardContent>
            {data.addOns.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-600">
                <Gift className="mx-auto mb-3 h-8 w-8 text-gray-400" />
                No add-ons yet. Click New add-on to create one.
              </div>
            ) : (
              <>
                <p className="mb-2 text-sm text-gray-600">
                  {chosen.length > 1 && !sameForAll && !draft
                    ? "These products have different add-ons now. Saving gives them all the same ones."
                    : "Customers see them in the order you tick them."}
                </p>
                <ul>
                  {data.addOns.map((a) => {
                    const position = ticked.indexOf(a.id);
                    return (
                      <li key={a.id} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" className={CHECKBOX} disabled={!canUpdate || (position < 0 && ticked.length >= data.max)} checked={position >= 0} onChange={() => setDraft(toggle(ticked, a.id))} />
                          {a.image?.startsWith("http") && <img src={a.image} alt="" className="h-10 w-10 rounded object-cover" />}
                          <span className="min-w-0">
                            <span className="block font-medium text-gray-800">{position >= 0 && `${position + 1}. `}{a.name}</span>
                            <span className="block text-gray-600">
                              ₹{a.price.toLocaleString("en-IN")}
                              {!a.isActive ? ", hidden from the store" : a.stock > 0 ? `, ${a.stock} in stock` : ", out of stock: not shown"}
                            </span>
                          </span>
                        </label>
                        <Link to={`/products/edit/${a.id}`} aria-label={`Edit ${a.name}`} className="text-[#6B46A8] hover:underline">Edit</Link>
                      </li>
                    );
                  })}
                </ul>
                {canUpdate && (
                  <Button className="mt-4 w-full" disabled={!chosen.length || !draft || saving} onClick={save}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {!chosen.length ? "Choose products first" : draft?.length === 0 ? `Remove add-ons from ${count}` : `Save for ${count}`}
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
