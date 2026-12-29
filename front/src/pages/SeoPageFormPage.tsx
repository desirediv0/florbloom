import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { categories as categoriesApi } from "@/api/adminService";
import { TiptapEditor } from "@/components/blog/TiptapEditor";
import { BlogSeoSection } from "@/components/blog/BlogSeoSection";
import { autoMetaDescription, autoMetaTitle, htmlToText, slugify } from "@/lib/blogSeo";

type Faq = { question: string; answer: string };
type Form = {
  title: string; slug: string; categoryId: string; description: string; additionalContent: string;
  faqs: Faq[]; metaTitle: string; metaDescription: string; keywords: string; isActive: boolean;
};
const EMPTY: Form = {
  title: "", slug: "", categoryId: "", description: "", additionalContent: "", faqs: [],
  metaTitle: "", metaDescription: "", keywords: "", isActive: true,
};
const labelCls = "text-xs font-semibold uppercase tracking-wide text-[#6B7280]";

export default function SeoPageFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = !!id;
  const [form, setForm] = useState<Form>(EMPTY);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [slugTouched, setSlugTouched] = useState(editing);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    categoriesApi.getCategories().then((r: any) => {
      const list = r.data?.data?.categories || [];
      setCats(list.map((c: any) => ({ id: c.id, name: c.name })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    api.get(`/api/admin/seo-pages/${id}`)
      .then((r) => {
        const p = r.data.data.page;
        setForm({
          title: p.title, slug: p.slug, categoryId: p.categoryId || "", description: p.description || "",
          additionalContent: p.additionalContent || "", faqs: Array.isArray(p.faqs) ? p.faqs : [],
          metaTitle: p.metaTitle || "", metaDescription: p.metaDescription || "", keywords: p.keywords || "",
          isActive: p.isActive,
        });
      })
      .catch((e) => setError(e?.response?.data?.message || "Could not load this page"))
      .finally(() => setLoading(false));
  }, [id]);

  const fallbackTitle = autoMetaTitle(form.title);
  const fallbackDescription = autoMetaDescription({ content: form.description, title: form.title });
  const autoGenerate = () =>
    set({
      metaTitle: fallbackTitle,
      metaDescription: fallbackDescription,
      keywords: form.keywords || form.title.toLowerCase(),
    });

  const setFaq = (i: number, patch: Partial<Faq>) =>
    set({ faqs: form.faqs.map((f, n) => (n === i ? { ...f, ...patch } : f)) });

  const save = async () => {
    setError("");
    if (!form.title.trim()) return setError("Page title is required");
    setSaving(true);
    try {
      const body = { ...form, categoryId: form.categoryId || null };
      if (editing) await api.put(`/api/admin/seo-pages/${id}`, body);
      else await api.post("/api/admin/seo-pages", body);
      toast.success(editing ? "Page updated" : "Page created");
      navigate("/blog/pages");
    } catch (e: any) {
      setError(e?.response?.data?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="space-y-4 p-6"><Skeleton className="h-96" /></div>;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <Link to="/blog/pages" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to Pages
      </Link>
      <Card>
        <CardContent className="space-y-6 p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="sp-title" className={labelCls}>Page title</Label>
              <Input
                id="sp-title" value={form.title} placeholder="e.g. Best Gifts for Men in Delhi"
                onChange={(e) => set({ title: e.target.value, ...(!slugTouched && { slug: slugify(e.target.value) }) })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sp-slug" className={labelCls}>URL slug</Label>
              <Input
                id="sp-slug" value={form.slug} placeholder="e.g. best-gifts-for-men-delhi"
                onChange={(e) => { setSlugTouched(true); set({ slug: slugify(e.target.value) }); }}
              />
              <p className="text-xs text-muted-foreground">Page address: /pages/{form.slug || "your-page-url"}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label className={labelCls}>Linked category</Label>
            <Select value={form.categoryId || "none"} onValueChange={(v) => set({ categoryId: v === "none" ? "" : v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No category</SelectItem>
                {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">The products of this category are shown on the page under your description.</p>
          </div>

          <div className="space-y-2">
            <Label className={labelCls}>Page description</Label>
            <p className="text-xs text-[#9CA3AF]">Shown at the top of the page. You can add pictures and tables with the toolbar.</p>
            <TiptapEditor value={form.description} onChange={(html) => set({ description: html })} disabled={saving} placeholder="Write the main text of this page…" />
          </div>

          <div className="space-y-2">
            <Label className={labelCls}>Additional SEO content</Label>
            <p className="text-xs text-[#9CA3AF]">Shown below the products. Extra text for search engines and visitors.</p>
            <TiptapEditor value={form.additionalContent} onChange={(html) => set({ additionalContent: html })} disabled={saving} placeholder="Extra content for SEO depth…" />
          </div>

          <div className="space-y-3">
            <Label className={labelCls}>FAQ section</Label>
            <p className="text-xs text-[#9CA3AF]">Shown as questions on the page and sent to Google as FAQ data.</p>
            {form.faqs.map((f, i) => (
              <div key={i} className="space-y-2 rounded-lg border p-3">
                <div className="flex gap-2">
                  <Input value={f.question} placeholder="Question" maxLength={300} onChange={(e) => setFaq(i, { question: e.target.value })} />
                  <Button type="button" variant="ghost" size="icon" onClick={() => set({ faqs: form.faqs.filter((_, n) => n !== i) })} aria-label="Remove FAQ">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <Textarea value={f.answer} rows={3} placeholder="Answer" maxLength={2000} onChange={(e) => setFaq(i, { answer: e.target.value })} />
              </div>
            ))}
            {form.faqs.length < 30 && (
              <Button type="button" variant="outline" className="w-full border-dashed" onClick={() => set({ faqs: [...form.faqs, { question: "", answer: "" }] })}>
                <Plus className="mr-2 h-4 w-4" /> Add FAQ
              </Button>
            )}
          </div>

          <BlogSeoSection
            idPrefix="seopage"
            metaTitle={form.metaTitle}
            metaDescription={form.metaDescription}
            keywords={form.keywords}
            onChange={(patch) => set(patch)}
            onAutoGenerate={autoGenerate}
            previewPath={`/pages/${form.slug || "your-page-url"}`}
            fallbackTitle={fallbackTitle}
            fallbackDescription={fallbackDescription || htmlToText(form.description).slice(0, 160)}
          />

          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <p className="text-sm font-medium">Published</p>
              <p className="text-xs text-muted-foreground">Off hides the page from the website and Google.</p>
            </div>
            <Switch checked={form.isActive} onCheckedChange={(v) => set({ isActive: v })} />
          </div>

          {error && (
            <div className="flex gap-2 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
            </div>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => navigate("/blog/pages")} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{editing ? "Save changes" : "Create page"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
