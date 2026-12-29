import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { badges as badgesApi } from "@/api/adminService";
import ProductPicker, { CHECKBOX, countOf, toggle, type PickerProduct } from "@/components/ProductPicker";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Design { text: string; bgColor: string; textColor: string }
interface Badge extends Design { id: string }
interface Product extends PickerProduct { badgeIds: string[] }
interface Data { badges: Badge[]; products: Product[]; max: number }

const NEW: Design = { text: "", bgColor: "#6B46A8", textColor: "#FFFFFF" };
const COLOR = "h-10 w-full cursor-pointer rounded-md border border-input bg-background p-1";

const Preview = ({ badge }: { badge: Design }) => (
  <span className="inline-block w-fit max-w-full truncate rounded-full px-2.5 py-1.5 text-xs font-medium leading-none" style={{ backgroundColor: badge.bgColor, color: badge.textColor }}>
    {badge.text || "Badge text"}
  </span>
);

const brightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const hardToRead = ({ bgColor, textColor }: Design) => {
  const [light, dark] = [brightness(bgColor), brightness(textColor)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05) < 4.5;
};

export default function BadgesPage() {
  const { canCreate, canUpdate, canDelete } = usePermission("products");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [design, setDesign] = useState<Design>(NEW);
  const [selected, setSelected] = useState<string[]>([]);
  // Ticked badges in display order. Null until the admin changes something.
  const [draft, setDraft] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await badgesApi.get();
      setData(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (action: Promise<any>) => {
    setBusy(true);
    try {
      const res = await action;
      toast.success(res.data.message);
      await load();
      return true;
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not save. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (failed && !data) {
    return (
      <div className="py-20 text-center">
        <p className="mb-4 text-sm text-gray-600">Could not load badges.</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const chosen = data.products.filter((p) => selected.includes(p.id));
  const sameForAll = chosen.every((p) => p.badgeIds.join() === chosen[0].badgeIds.join());
  const ticked = draft ?? (chosen.length && sameForAll ? chosen[0].badgeIds : []);
  const nameOf = (id: string) => data.badges.find((b) => b.id === id)?.text;
  const usedBy = (id: string) => data.products.filter((p) => p.badgeIds.includes(id)).length;

  const stopEditing = () => { setEditingId(null); setDesign(NEW); };
  const saveDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(editingId ? badgesApi.update(editingId, design) : badgesApi.create(design))) stopEditing();
  };
  const remove = async (badge: Badge) => {
    const used = usedBy(badge.id);
    if (!window.confirm(`Delete the badge "${badge.text}"?${used ? ` It will disappear from ${countOf(used)}.` : ""}`)) return;
    if (await run(badgesApi.remove(badge.id))) {
      setDraft(null);
      if (editingId === badge.id) stopEditing();
    }
  };
  const assign = async () => {
    if (await run(badgesApi.assign(chosen.map((p) => p.id), ticked))) { setSelected([]); setDraft(null); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">Badges</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600">Labels such as Best Seller on product cards and product pages. Set the text and colours, then choose which products show them.</p>
      </div>

      {(editingId ? canUpdate : canCreate) && (
        <Card>
          <CardHeader><CardTitle className="text-lg">{editingId ? "Edit badge" : "New badge"}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={saveDesign} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
              <div className="lg:col-span-2"><Label htmlFor="badge-text">Text</Label><Input id="badge-text" required maxLength={24} placeholder="Best Seller" value={design.text} onChange={(e) => setDesign({ ...design, text: e.target.value })} /></div>
              <div><Label htmlFor="badge-bg">Background</Label><input id="badge-bg" type="color" className={COLOR} value={design.bgColor} onChange={(e) => setDesign({ ...design, bgColor: e.target.value })} /></div>
              <div><Label htmlFor="badge-color">Text colour</Label><input id="badge-color" type="color" className={COLOR} value={design.textColor} onChange={(e) => setDesign({ ...design, textColor: e.target.value })} /></div>
              <div className="flex h-10 items-center"><Preview badge={design} /></div>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>{editingId ? "Save" : "Create"}</Button>
                {editingId && <Button type="button" variant="outline" onClick={stopEditing}>Cancel</Button>}
              </div>
            </form>
            {hardToRead(design) && <p className="mt-3 text-sm text-[#92400E]">These two colours are close together, so the badge is hard to read.</p>}
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <ProductPicker products={data.products} selected={selected} onChange={setSelected} describe={(p) => p.badgeIds.map(nameOf).join(", ")} noneLabel="No badges" />

        <Card className="lg:sticky lg:top-6 lg:col-span-2">
          <CardHeader><CardTitle className="text-lg">2. Tick their badges</CardTitle></CardHeader>
          <CardContent>
            {data.badges.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-600">No badges yet. Create the first one above.</p>
            ) : (
              <>
                <p className="mb-2 text-sm text-gray-600">
                  {chosen.length > 1 && !sameForAll && !draft
                    ? "These products have different badges now. Saving gives them all the same ones."
                    : `Up to ${data.max} per product, shown in the order you tick them.`}
                </p>
                <ul>
                  {data.badges.map((b) => {
                    const position = ticked.indexOf(b.id);
                    return (
                      <li key={b.id} className="flex items-center gap-2 border-b py-2 text-sm last:border-0">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" className={CHECKBOX} disabled={!canUpdate || (position < 0 && ticked.length >= data.max)} checked={position >= 0} onChange={() => setDraft(toggle(ticked, b.id))} />
                          <Preview badge={b} />
                          <span className="whitespace-nowrap text-gray-600">{countOf(usedBy(b.id))}</span>
                        </label>
                        {canUpdate && <Button variant="ghost" size="icon" aria-label={`Edit ${b.text}`} onClick={() => { setEditingId(b.id); setDesign({ text: b.text, bgColor: b.bgColor, textColor: b.textColor }); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil className="h-4 w-4" /></Button>}
                        {canDelete && <Button variant="ghost" size="icon" aria-label={`Delete ${b.text}`} onClick={() => remove(b)}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
                      </li>
                    );
                  })}
                </ul>
                {canUpdate && (
                  <Button className="mt-4 w-full" disabled={!chosen.length || !draft || busy} onClick={assign}>
                    {!chosen.length ? "Choose products first" : draft?.length === 0 ? `Remove badges from ${countOf(chosen.length)}` : `Save for ${countOf(chosen.length)}`}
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
