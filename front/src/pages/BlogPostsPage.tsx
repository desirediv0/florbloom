import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TablePagination } from "@/components/ui/table-pagination";
import { AlertTriangle, ExternalLink, FileText, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { blog, BlogPostRow } from "@/api/adminService";
import { usePermission } from "@/hooks/usePermission";
import { useDebounce } from "@/utils/debounce";

const STORE_URL = (import.meta.env.VITE_STORE_URL as string | undefined) || "";
const PAGE_SIZES = [15, 30, 50];

const dateText = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function BlogPostsPage() {
  const { canCreate, canUpdate, canDelete } = usePermission("blog");
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
  const limitParam = parseInt(params.get("limit") || "15", 10);
  const limit = PAGE_SIZES.includes(limitParam) ? limitParam : 15;
  const status = params.get("status") || "";
  const searchQuery = params.get("search") || "";

  const update = (patch: Record<string, string | number | null>, replace = false) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          const val = v === null ? "" : String(v);
          if (!val || (k === "page" && val === "1") || (k === "limit" && val === "15")) next.delete(k);
          else next.set(k, val);
        }
        return next;
      },
      { replace }
    );

  const [posts, setPosts] = useState<BlogPostRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ published: 0, drafts: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [searchText, setSearchText] = useState(searchQuery);
  const debounced = useDebounce(searchText, 400);
  useEffect(() => {
    if (debounced.trim() !== searchQuery) update({ search: debounced.trim(), page: 1 }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const [toDelete, setToDelete] = useState<BlogPostRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await blog.listPosts({ page, limit, search: searchQuery, status });
      setPosts(res.data?.data?.posts || []);
      setTotal(res.data?.data?.pagination?.total || 0);
      if (res.data?.data?.summary) setSummary(res.data.data.summary);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load posts");
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, status]);

  useEffect(() => {
    load();
  }, [load, reload]);

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      setDeleting(true);
      await blog.deletePost(toDelete.id);
      toast.success("Post deleted");
      setToDelete(null);
      setReload((n) => n + 1);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  const tabs = [
    { key: "", label: "All", count: summary.total },
    { key: "published", label: "Published", count: summary.published },
    { key: "draft", label: "Drafts", count: summary.drafts },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">Blog Posts</h1>
            <p className="mt-1.5 text-sm text-[#9CA3AF]">Write and manage your blog. Published posts appear on your store&apos;s blog.</p>
          </div>
          {canCreate && (
            <Button asChild className="self-start sm:self-auto">
              <Link to="/blog/posts/new">
                <Plus className="mr-2 h-4 w-4" /> Create New Post
              </Link>
            </Button>
          )}
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      <Card className="rounded-xl border-[#E5E7EB] bg-white">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="flex gap-1 rounded-lg bg-[#F3F4F6] p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => update({ status: t.key, page: 1 })}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium md:flex-none ${status === t.key ? "bg-white text-[#1F2937] shadow-sm" : "text-[#6B7280]"}`}
              >
                {t.label} <span className="ml-1 text-xs text-[#9CA3AF]">{t.count}</span>
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <Input placeholder="Search post title or URL…" className="pl-10" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          </div>
          {(searchQuery || status) && (
            <Button variant="ghost" onClick={() => { setSearchText(""); update({ search: null, status: null, page: 1 }); }}>
              <X className="mr-1 h-4 w-4" /> Clear
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden rounded-xl border-[#E5E7EB] bg-white">
        <CardContent className="p-0">
          {error ? (
            <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
              <AlertTriangle className="h-8 w-8 text-[#EF4444]" />
              <p className="text-sm text-[#9CA3AF]">{error}</p>
              <Button onClick={load}>Try again</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#F9FAFB] hover:bg-[#F9FAFB]">
                  <TableHead className="min-w-[260px] pl-4 sm:pl-6">Title &amp; slug</TableHead>
                  <TableHead className="hidden md:table-cell">Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Published</TableHead>
                  <TableHead className="w-28 pr-4 text-right sm:pr-6">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && posts.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell className="pl-4 sm:pl-6"><Skeleton className="h-4 w-56" /></TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                      <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell className="pr-4 sm:pr-6"><Skeleton className="ml-auto h-8 w-20" /></TableCell>
                    </TableRow>
                  ))
                ) : posts.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="py-16 text-center">
                      <FileText className="mx-auto mb-3 h-8 w-8 text-[#9CA3AF]" />
                      <p className="font-medium text-[#1F2937]">{searchQuery || status ? "No posts match" : "No posts yet"}</p>
                      {canCreate && !searchQuery && !status && (
                        <Button asChild className="mt-4">
                          <Link to="/blog/posts/new"><Plus className="mr-2 h-4 w-4" /> Write your first post</Link>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  posts.map((p) => (
                    <TableRow key={p.id} className={`hover:bg-[#F3F7F6] ${loading ? "opacity-60" : ""}`}>
                      <TableCell className="pl-4 sm:pl-6">
                        <p className="font-medium text-[#1F2937]">{p.title}</p>
                        <p className="truncate text-xs text-[#9CA3AF]">/blog/{p.slug}</p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {p.categories[0] ? <Badge className="border-[#E5E7EB] bg-[#F3F4F6] uppercase text-[#4B5563]">{p.categories[0].name}</Badge> : <span className="text-[#9CA3AF]">—</span>}
                      </TableCell>
                      <TableCell>
                        {p.isPublished ? (
                          <Badge className="border-[#D1FAE5] bg-[#ECFDF5] uppercase text-[#16A34A]">Published</Badge>
                        ) : (
                          <Badge className="border-[#E5E7EB] bg-[#F3F4F6] uppercase text-[#6B7280]">Draft</Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-sm text-[#6B7280] lg:table-cell">{dateText(p.publishedAt)}</TableCell>
                      <TableCell className="pr-4 text-right sm:pr-6">
                        <div className="flex justify-end gap-1">
                          {p.isPublished && STORE_URL && (
                            <Button asChild variant="ghost" size="icon" className="h-8 w-8" aria-label="View on store">
                              <a href={`${STORE_URL}/blog/${p.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4 text-[#4B5563]" /></a>
                            </Button>
                          )}
                          {canUpdate && (
                            <Button asChild variant="ghost" size="icon" className="h-8 w-8" aria-label="Edit">
                              <Link to={`/blog/posts/edit/${p.id}`}><Pencil className="h-4 w-4 text-[#4B5563]" /></Link>
                            </Button>
                          )}
                          {canDelete && (
                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-[#FEF2F2]" aria-label="Delete" onClick={() => setToDelete(p)}>
                              <Trash2 className="h-4 w-4 text-[#EF4444]" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
          {!error && (
            <TablePagination
              page={page}
              pageSize={limit}
              total={total}
              disabled={loading}
              pageSizeOptions={PAGE_SIZES}
              onPageChange={(pg) => update({ page: pg })}
              onPageSizeChange={(size) => update({ limit: size, page: 1 })}
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={!!toDelete} onOpenChange={(open) => !deleting && !open && setToDelete(null)}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
            <DialogDescription>&quot;{toDelete?.title}&quot; will be removed from your store for good.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button className="bg-[#EF4444] text-white hover:bg-[#DC2626]" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
