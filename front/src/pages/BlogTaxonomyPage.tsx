import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Loader2, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { blog, BlogTaxonomy } from "@/api/adminService";
import { usePermission } from "@/hooks/usePermission";
import { BlogSeoSection } from "@/components/blog/BlogSeoSection";
import { autoMetaDescription, autoMetaTitle, slugify } from "@/lib/blogSeo";

type Kind = "category" | "tag";

const emptyForm = { name: "", slug: "", description: "", metaTitle: "", metaDescription: "" };

/** One page for both Blog Categories and Blog Tags (they have the same fields). */
export default function BlogTaxonomyPage({ kind }: { kind: Kind }) {
  const label = kind === "category" ? "Category" : "Tag";
  const plural = kind === "category" ? "Categories" : "Tags";
  const base = kind === "category" ? "category" : "tag";
  const api = kind === "category"
    ? { list: blog.listCategories, create: blog.createCategory, update: blog.updateCategory, remove: blog.deleteCategory }
    : { list: blog.listTags, create: blog.createTag, update: blog.updateTag, remove: blog.deleteTag };

  const { canCreate, canUpdate, canDelete } = usePermission("blog");
  const [items, setItems] = useState<BlogTaxonomy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BlogTaxonomy | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [toDelete, setToDelete] = useState<BlogTaxonomy | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.list();
      setItems(res.data?.data?.items || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setSlugTouched(false);
    setFormError(null);
    setOpen(true);
  };
  const openEdit = (item: BlogTaxonomy) => {
    setEditing(item);
    setForm({ name: item.name, slug: item.slug, description: item.description || "", metaTitle: item.metaTitle || "", metaDescription: item.metaDescription || "" });
    setSlugTouched(true);
    setFormError(null);
    setOpen(true);
  };

  const fallbackTitle = form.name ? autoMetaTitle(`${form.name}${kind === "category" ? "" : " articles"}`) : "";
  const fallbackDescription = form.name ? autoMetaDescription({ summary: form.description, title: `Read our latest ${form.name} ${kind === "tag" ? "articles" : "guides and articles"}.` }) : "";

  const save = async () => {
    setFormError(null);
    if (!form.name.trim()) return setFormError(`${label} name is required`);
    if (form.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) return setFormError("URL slug can only have lowercase letters, numbers and dashes");
    try {
      setSaving(true);
      const payload = { ...form, slug: form.slug || undefined };
      if (editing) await api.update(editing.id, payload);
      else await api.create(payload);
      toast.success(`${label} ${editing ? "updated" : "created"}`);
      setOpen(false);
      load();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      setDeleting(true);
      await api.remove(toDelete.id);
      toast.success(`${label} deleted`);
      setToDelete(null);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">Blog {plural}</h1>
            <p className="mt-1.5 text-sm text-[#9CA3AF]">
              {kind === "category" ? "Group your posts. Each category gets its own page on the store, with its own SEO." : "Label posts with topics. Each tag gets its own page on the store, with its own SEO."}
            </p>
          </div>
          {canCreate && (
            <Button onClick={openCreate} className="self-start sm:self-auto">
              <Plus className="mr-2 h-4 w-4" /> Create New {label}
            </Button>
          )}
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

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
                  <TableHead className="min-w-[220px] pl-4 sm:pl-6">Name &amp; slug</TableHead>
                  <TableHead>Posts</TableHead>
                  <TableHead className="hidden md:table-cell">SEO</TableHead>
                  <TableHead className="w-24 pr-4 text-right sm:pr-6">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell className="pl-4 sm:pl-6"><Skeleton className="h-4 w-40" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell className="pr-4 sm:pr-6"><Skeleton className="ml-auto h-8 w-16" /></TableCell>
                    </TableRow>
                  ))
                ) : items.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={4} className="py-16 text-center">
                      <Tag className="mx-auto mb-3 h-8 w-8 text-[#9CA3AF]" />
                      <p className="font-medium text-[#1F2937]">No {plural.toLowerCase()} yet</p>
                      {canCreate && <Button className="mt-4" onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Create {label}</Button>}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => (
                    <TableRow key={item.id} className="hover:bg-[#F3F7F6]">
                      <TableCell className="pl-4 sm:pl-6">
                        <p className="font-medium text-[#1F2937]">{item.name}</p>
                        <p className="text-xs text-[#9CA3AF]">/blog/{base}/{item.slug}</p>
                      </TableCell>
                      <TableCell><Badge className="border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563]">{item.postCount} {item.postCount === 1 ? "post" : "posts"}</Badge></TableCell>
                      <TableCell className="hidden md:table-cell">
                        {item.metaTitle && item.metaDescription ? <Badge className="border-[#D1FAE5] bg-[#ECFDF5] text-[#16A34A]">Set</Badge> : <Badge className="border-[#FEF3C7] bg-[#FFFBEB] text-[#D97706]">Auto</Badge>}
                      </TableCell>
                      <TableCell className="pr-4 text-right sm:pr-6">
                        <div className="flex justify-end gap-1">
                          {canUpdate && <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Edit" onClick={() => openEdit(item)}><Pencil className="h-4 w-4 text-[#4B5563]" /></Button>}
                          {canDelete && <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-[#FEF2F2]" aria-label="Delete" onClick={() => setToDelete(item)}><Trash2 className="h-4 w-4 text-[#EF4444]" /></Button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(o) => !saving && setOpen(o)}>
        <DialogContent className="max-w-2xl bg-white p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${label}` : `Create ${label}`}</DialogTitle>
            <DialogDescription>These details also appear on the {label.toLowerCase()}&apos;s page on your store.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tx-name">Name</Label>
                <Input id="tx-name" value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tx-slug">URL slug</Label>
                <Input id="tx-slug" value={form.slug} onChange={(e) => { setSlugTouched(true); setForm({ ...form, slug: e.target.value.toLowerCase() }); }} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tx-desc">Description (shown at the top of its page)</Label>
              <Textarea id="tx-desc" value={form.description} rows={3} maxLength={600} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <BlogSeoSection
              idPrefix="tx"
              showKeywords={false}
              metaTitle={form.metaTitle}
              metaDescription={form.metaDescription}
              onChange={(patch) => setForm({ ...form, ...patch })}
              onAutoGenerate={() => {
                if (!form.name.trim()) return toast.error("Enter the name first");
                setForm({ ...form, metaTitle: fallbackTitle, metaDescription: fallbackDescription });
              }}
              previewPath={`/blog/${base}/${form.slug || "url-slug"}`}
              fallbackTitle={fallbackTitle}
              fallbackDescription={fallbackDescription}
            />
            {formError && (
              <div className="flex gap-2 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" /> <span>{formError}</span>
              </div>
            )}
          </div>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {editing ? "Save changes" : `Create ${label}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(o) => !deleting && !o && setToDelete(null)}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Delete {label.toLowerCase()}?</DialogTitle>
            <DialogDescription>&quot;{toDelete?.name}&quot; is removed. Posts stay; they just lose this {label.toLowerCase()}.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button className="bg-[#EF4444] text-white hover:bg-[#DC2626]" onClick={remove} disabled={deleting}>
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
