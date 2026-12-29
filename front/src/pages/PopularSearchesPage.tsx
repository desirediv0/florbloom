import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, X } from "lucide-react";
import { popularSearches as searchesApi } from "@/api/adminService";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface Data { searches: { text: string; products: number }[]; max: number }

export default function PopularSearchesPage() {
  const { canUpdate } = usePermission("products");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // Null until the admin changes something
  const [draft, setDraft] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await searchesApi.get();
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
        <p className="mb-4 text-sm text-gray-600">Could not load popular searches.</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const list = draft ?? data.searches.map((s) => s.text);
  const foundBy = (text: string) => data.searches.find((s) => s.text === text)?.products;
  const swap = (a: number, b: number) => setDraft(list.map((text, i) => (i === a ? list[b] : i === b ? list[a] : text)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await searchesApi.set(list);
      toast.success(res.data.message);
      await load();
      setDraft(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">Popular searches</h1>
        <p className="mt-1 text-sm text-gray-600">Shown in the store as soon as a customer opens the search box, in this order. The occasions, people and categories next to them come from your categories.</p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={save}>
            {list.length === 0 && <p className="mb-4 text-sm text-gray-600">No popular searches. The section is hidden in the store.</p>}
            <ul className="space-y-3">
              {list.map((text, i) => {
                const found = foundBy(text);
                return (
                  <li key={i}>
                    <div className="flex items-center gap-1">
                      <Input aria-label={`Search ${i + 1}`} maxLength={40} disabled={!canUpdate} value={text} placeholder="Red roses" onChange={(e) => setDraft(list.map((t, n) => (n === i ? e.target.value : t)))} />
                      {canUpdate && (
                        <>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${text || "this"} up`} disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp className="h-4 w-4" /></Button>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${text || "this"} down`} disabled={i === list.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown className="h-4 w-4" /></Button>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${text || "this"}`} onClick={() => setDraft(list.filter((_, n) => n !== i))}><X className="h-4 w-4" /></Button>
                        </>
                      )}
                    </div>
                    {found !== undefined && <p className={`mt-1 text-sm ${found ? "text-gray-600" : "text-[#92400E]"}`}>{found ? `Finds ${found} ${found === 1 ? "product" : "products"}` : "Finds no products, so better to change it"}</p>}
                  </li>
                );
              })}
            </ul>
            {canUpdate && (
              <div className="mt-5 flex gap-3">
                <Button type="button" variant="outline" disabled={list.length >= data.max} onClick={() => setDraft([...list, ""])}><Plus className="mr-1 h-4 w-4" /> Add search</Button>
                <Button type="submit" disabled={!draft || saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
