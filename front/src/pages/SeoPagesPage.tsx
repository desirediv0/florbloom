import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Pencil, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { usePermission } from "@/hooks/usePermission";

type Row = { id: string; title: string; slug: string; isActive: boolean; updatedAt: string; category: { name: string } | null };
const STORE = (import.meta.env.VITE_STORE_URL as string) || "http://localhost:3000";

export default function SeoPagesPage() {
  const { canCreate, canUpdate, canDelete } = usePermission("blog");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get("page") || "1"));
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: "15" });
      if (search.trim()) q.set("search", search.trim());
      const r = await api.get(`/api/admin/seo-pages?${q}`);
      setRows(r.data.data.pages);
      setPages(r.data.data.pagination.pages);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Could not load pages");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async (r: Row) => {
    if (!window.confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/api/admin/seo-pages/${r.id}`);
      toast.success("Page deleted");
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Could not delete");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">SEO Pages</h1>
          <p className="text-sm text-muted-foreground">Landing pages that rank on Google, each linked to a category.</p>
        </div>
        {canCreate && (
          <Button onClick={() => navigate("/blog/pages/new")}><Plus className="mr-2 h-4 w-4" />New page</Button>
        )}
      </div>
      <Input placeholder="Search by title or URL…" value={search} onChange={(e) => { setSearch(e.target.value); setParams({}); }} className="max-w-sm" />
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs">
            <tr><th className="p-3">Title</th><th className="p-3">Category</th><th className="p-3">Status</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No pages yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3">
                  <p className="font-medium">{r.title}</p>
                  <p className="text-xs text-muted-foreground">/pages/{r.slug}</p>
                </td>
                <td className="p-3">{r.category?.name || "-"}</td>
                <td className="p-3"><Badge variant={r.isActive ? "default" : "secondary"}>{r.isActive ? "Published" : "Hidden"}</Badge></td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" asChild aria-label="View"><a href={`${STORE}/pages/${r.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
                    {canUpdate && <Button variant="ghost" size="icon" asChild aria-label="Edit"><Link to={`/blog/pages/edit/${r.id}`}><Pencil className="h-4 w-4" /></Link></Button>}
                    {canDelete && <Button variant="ghost" size="icon" onClick={() => remove(r)} aria-label="Delete"><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })}>Previous</Button>
          <span>{page} / {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setParams({ page: String(page + 1) })}>Next</Button>
        </div>
      )}
    </div>
  );
}
