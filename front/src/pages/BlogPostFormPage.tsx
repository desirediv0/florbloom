import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, ArrowLeft, ImagePlus, Link2, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { blog, BlogTaxonomy } from "@/api/adminService";
import { TiptapEditor } from "@/components/blog/TiptapEditor";
import { BlogSeoSection } from "@/components/blog/BlogSeoSection";
import { autoKeywords, autoMetaDescription, autoMetaTitle, slugify } from "@/lib/blogSeo";
import { cn } from "@/lib/utils";

const empty = {
  title: "",
  slug: "",
  summary: "",
  content: "",
  categoryId: "",
  tagIds: [] as string[],
  isPublished: false,
  coverImage: "", // storage key or a full address
  coverImageUrl: "", // what to show as preview
  coverImageAlt: "",
  metaTitle: "",
  metaDescription: "",
  keywords: "",
};

export default function BlogPostFormPage({ mode }: { mode: "create" | "edit" }) {
  const navigate = useNavigate();
  const { id } = useParams();

  const [form, setForm] = useState(empty);
  const [categories, setCategories] = useState<BlogTaxonomy[]>([]);
  const [tags, setTags] = useState<BlogTaxonomy[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (patch: Partial<typeof empty>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const [cats, tgs] = await Promise.all([blog.listCategories(), blog.listTags()]);
        if (cancelled) return;
        setCategories(cats.data?.data?.items || []);
        setTags(tgs.data?.data?.items || []);
        if (mode === "edit" && id) {
          const res = await blog.getPost(id);
          if (cancelled) return;
          const p = res.data?.data?.post;
          setForm({
            title: p.title || "",
            slug: p.slug || "",
            summary: p.summary || "",
            content: p.content || "",
            categoryId: p.categories?.[0]?.id || "",
            tagIds: (p.tags || []).map((t: any) => t.id),
            isPublished: !!p.isPublished,
            coverImage: p.rawCoverImage || "",
            coverImageUrl: p.coverImage || "",
            coverImageAlt: p.coverImageAlt || "",
            metaTitle: p.metaTitle || "",
            metaDescription: p.metaDescription || "",
            keywords: p.keywords || "",
          });
        }
      } catch (err: any) {
        if (!cancelled) setLoadError(err?.response?.data?.message || err?.message || "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, id]);

  const categoryName = categories.find((c) => c.id === form.categoryId)?.name || "";
  const tagNames = useMemo(() => tags.filter((t) => form.tagIds.includes(t.id)).map((t) => t.name), [tags, form.tagIds]);

  const fallbackTitle = autoMetaTitle(form.title);
  const fallbackDescription = autoMetaDescription({ summary: form.summary, content: form.content, title: form.title });

  const autoGenerate = () => {
    if (!form.title.trim()) return toast.error("Write the post title first");
    set({
      metaTitle: autoMetaTitle(form.title),
      metaDescription: autoMetaDescription({ summary: form.summary, content: form.content, title: form.title }),
      keywords: autoKeywords({ title: form.title, tags: tagNames, categories: categoryName ? [categoryName] : [] }),
    });
    toast.success("SEO fields filled. You can still edit them.");
  };

  const onTitle = (title: string) => set({ title, ...(slugTouched ? {} : { slug: slugify(title) }) });

  const uploadCover = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) return toast.error("Image must be 5MB or smaller");
    // Soft check (never blocks): warn when the picture will look blurry or get cropped a lot
    const dims = await new Promise<{ w: number; h: number } | null>((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => { resolve({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
      img.onerror = () => { resolve(null); URL.revokeObjectURL(url); };
      img.src = url;
    });
    if (dims) {
      const ratio = dims.w / dims.h;
      if (dims.w < 1200) toast.warning(`This image is ${dims.w}×${dims.h}px. It may look blurry. Use at least 1200 px wide (best: 1600×900).`);
      else if (ratio < 1.5 || ratio > 2.05) toast.warning(`This image is ${dims.w}×${dims.h}px. The ideal shape is 16:9 (like 1600×900); other shapes get cropped on blog cards.`);
    }
    try {
      setUploading(true);
      const res = await blog.uploadImage(file);
      set({ coverImage: res.data.data.key, coverImageUrl: res.data.data.url });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = async (publish: boolean | null) => {
    setError(null);
    if (!form.title.trim()) return setError("Please write a post title");
    if (form.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) return setError("URL slug can only have lowercase letters, numbers and dashes");
    const willPublish = publish === null ? form.isPublished : publish;
    if (willPublish && !form.content.replace(/<[^>]*>/g, "").trim() && !/<img/i.test(form.content)) return setError("Write some content before publishing");

    const payload = {
      title: form.title,
      slug: form.slug || undefined,
      summary: form.summary,
      content: form.content,
      categoryIds: form.categoryId ? [form.categoryId] : [],
      tagIds: form.tagIds,
      isPublished: willPublish,
      coverImage: form.coverImage,
      coverImageAlt: form.coverImageAlt,
      // empty SEO fields are saved empty; the store then uses the same automatic text shown in the preview
      metaTitle: form.metaTitle,
      metaDescription: form.metaDescription,
      keywords: form.keywords,
    };
    try {
      setSaving(true);
      if (mode === "create") await blog.createPost(payload);
      else if (id) await blog.updatePost(id, payload);
      toast.success(willPublish ? "Post published" : "Post saved as draft");
      navigate("/blog/posts");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[480px] rounded-xl" />
      </div>
    );
  }
  if (loadError) {
    return (
      <Card className="mx-auto max-w-xl rounded-xl border-[#FEE2E2]">
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <AlertTriangle className="h-8 w-8 text-[#EF4444]" />
          <p className="text-sm text-[#9CA3AF]">{loadError}</p>
          <Button onClick={() => navigate(0)}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-4">
        <Link to="/blog/posts" className="inline-flex items-center text-sm text-[#6B7280] hover:text-[#1F2937]">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to posts
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">{mode === "create" ? "Create New Post" : "Edit Post"}</h1>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      <Card className="rounded-xl border-[#E5E7EB] bg-white">
        <CardContent className="space-y-6 p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title" className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Post title</Label>
              <Input id="title" value={form.title} maxLength={200} placeholder="e.g. 10 Gift Ideas for Winter" onChange={(e) => onTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug" className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">URL slug</Label>
              <Input
                id="slug"
                value={form.slug}
                placeholder="gift-ideas-for-winter"
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value.toLowerCase() });
                }}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category" className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Category</Label>
              <select id="category" value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value })} className="h-10 w-full rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-primary focus:outline-none">
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="text-xs text-[#9CA3AF]">No categories yet. <Link to="/blog/categories" className="underline">Create one</Link>.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="status" className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Status</Label>
              <select id="status" value={form.isPublished ? "published" : "draft"} onChange={(e) => set({ isPublished: e.target.value === "published" })} className="h-10 w-full rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-primary focus:outline-none">
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Tags</Label>
            {tags.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No tags yet. <Link to="/blog/tags" className="underline">Create tags</Link>.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.map((t) => {
                  const on = form.tagIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => set({ tagIds: on ? form.tagIds.filter((x) => x !== t.id) : [...form.tagIds, t.id] })}
                      className={cn("rounded-full border px-3 py-1 text-xs font-medium transition-colors", on ? "border-[#4CAF50] bg-[#E8F5E9] text-[#2E7D32]" : "border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]")}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="summary" className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Short summary (shown on the blog list)</Label>
            <Textarea id="summary" value={form.summary} rows={2} maxLength={400} onChange={(e) => set({ summary: e.target.value })} placeholder="One or two sentences about this post" />
          </div>

          {/* Cover image */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Cover image</Label>
            {form.coverImageUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-[#E5E7EB]">
                <img src={form.coverImageUrl} alt="" className="max-h-72 w-full object-cover" />
                <Button type="button" size="icon" variant="secondary" className="absolute right-2 top-2 h-8 w-8" onClick={() => set({ coverImage: "", coverImageUrl: "" })} aria-label="Remove cover image">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) uploadCover(f);
                }}
                className="flex h-44 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#E5E7EB] text-center transition-colors hover:border-primary hover:bg-[#F3F7F6]"
              >
                {uploading ? <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" /> : <ImagePlus className="h-6 w-6 text-[#9CA3AF]" />}
                <span className="mt-2 text-sm font-medium text-[#1F2937]">Drag &amp; drop or click to upload</span>
                <span className="text-xs text-[#9CA3AF]">PNG, JPG, WEBP up to 5MB</span>
                <span className="mt-1 text-xs font-medium text-[#2E7D32]">Best size: 1600 × 900 px (16:9)</span>
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadCover(f); e.target.value = ""; }} />
            <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-3 text-xs leading-relaxed text-[#1E40AF]">
              <p className="font-semibold">Image size guide</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5">
                <li><b>Cover image:</b> 1600 × 900 px (16:9 shape). The same picture is used on the blog card, the blog page and when the post is shared. Minimum 1200 px wide, up to 5MB.</li>
                <li><b>Pictures inside the post:</b> about 1200 px wide. They always fit the page width, so wider is fine but not needed. Keep each under 5MB (JPG or WEBP loads fastest).</li>
                <li>Keep faces and text in the middle: the edges can be trimmed on cards.</li>
                <li>Add a short alt text for every image. It helps Google and visitors who cannot see images.</li>
              </ul>
            </div>
            <button type="button" className="inline-flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#1F2937]" onClick={() => setShowUrlInput((s) => !s)}>
              <Link2 className="h-3.5 w-3.5" /> Or paste image URL
            </button>
            {showUrlInput && (
              <Input placeholder="https://…" value={form.coverImage.startsWith("http") ? form.coverImage : ""} onChange={(e) => set({ coverImage: e.target.value.trim(), coverImageUrl: e.target.value.trim() })} />
            )}
            {form.coverImageUrl && (
              <Input placeholder="Image description (alt text, good for SEO)" value={form.coverImageAlt} maxLength={200} onChange={(e) => set({ coverImageAlt: e.target.value })} />
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Post content</Label>
            <p className="text-xs text-[#9CA3AF]">
              Add a picture anywhere: put the cursor where you want it and click the image button (~1200 px wide is ideal). Add a table with the table button, then use the row/column buttons that appear while you are inside it.
            </p>
            <TiptapEditor value={form.content} onChange={(html) => set({ content: html })} disabled={saving} />
          </div>

          <BlogSeoSection
            idPrefix="post"
            metaTitle={form.metaTitle}
            metaDescription={form.metaDescription}
            keywords={form.keywords}
            onChange={(patch) => set(patch)}
            onAutoGenerate={autoGenerate}
            previewPath={`/blog/${form.slug || "your-post-url"}`}
            fallbackTitle={fallbackTitle}
            fallbackDescription={fallbackDescription}
          />

          {error && (
            <div className="flex gap-2 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => navigate("/blog/posts")} disabled={saving}>Cancel</Button>
            {mode === "create" ? (
              <>
                <Button variant="outline" disabled={saving} onClick={() => save(false)}>Save draft</Button>
                <Button disabled={saving} onClick={() => save(true)}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Publish
                </Button>
              </>
            ) : (
              <Button disabled={saving} onClick={() => save(null)}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save changes
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
