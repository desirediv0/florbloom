import sanitizeHtml from "sanitize-html";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";
import { getFileUrl } from "../utils/deleteFromS3.js";
import { processAndUploadImage } from "../middlewares/multer.middlerware.js";
import { createSlug } from "../helper/Slug.js";

// ------------------------------------------------------------------------------------------
// helpers
// ------------------------------------------------------------------------------------------

const mediaUrl = (value) => (!value ? null : /^https?:\/\//i.test(value) ? value : getFileUrl(value));

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// What the editor may produce. Everything else (scripts, iframes, inline handlers...) is removed on save,
// so a post can never inject code into the storefront.
const CLEAN_HTML = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "p", "br", "hr", "ul", "ol", "li", "blockquote", "pre", "code",
    "strong", "b", "em", "i", "s", "u", "a", "img", "figure", "figcaption",
    "table", "thead", "tbody", "tr", "th", "td",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["http", "https"] },
  transformTags: {
    h1: "h2",
    a: (tagName, attribs) => {
      const external = /^https?:\/\//i.test(attribs.href || "");
      return { tagName, attribs: { ...attribs, ...(external ? { target: "_blank", rel: "noopener noreferrer" } : {}) } };
    },
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
  },
};
export const cleanContent = (html) => sanitizeHtml(String(html || ""), CLEAN_HTML);
// `loading` is added by the transform above; allow it through
CLEAN_HTML.allowedAttributes.img.push("loading");

export const plainText = (html) =>
  sanitizeHtml(String(html || ""), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// SEO clean-up when a post is shown: a single H1 (the title) and an alt text on every image
const escAttr = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
export const seoReady = (html, title) =>
  String(html || "")
    .replace(/<h1(\s|>)/gi, "<h2$1")
    .replace(/<\/h1>/gi, "</h2>")
    .replace(/<img([^>]*?)\salt=""/gi, (m, rest) => `<img${rest} alt="${escAttr(title)}"`)
    .replace(/<img((?![^>]*\salt=)[^>]*)>/gi, (m, rest) => `<img${rest} alt="${escAttr(title)}">`);

const readingTime = (html) => Math.max(1, Math.ceil(plainText(html).split(" ").filter(Boolean).length / 200));

export const str = (v, max) => {
  if (v === undefined) return undefined;
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
};

export async function uniqueSlug(model, base, excludeId) {
  const root = createSlug(base) || "post";
  let slug = root;
  let n = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await prisma[model].findFirst({ where: { slug, ...(excludeId && { id: { not: excludeId } }) }, select: { id: true } })) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

export const checkSlug = async (model, slug, excludeId) => {
  if (!SLUG_RE.test(slug)) throw new ApiError(400, "URL slug can only have lowercase letters, numbers and dashes");
  const taken = await prisma[model].findFirst({ where: { slug, ...(excludeId && { id: { not: excludeId } }) }, select: { id: true } });
  if (taken) throw new ApiError(409, "This URL slug is already used. Choose another.");
};

const postCard = (p) => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  summary: p.summary,
  coverImage: mediaUrl(p.coverImage),
  coverImageAlt: p.coverImageAlt || p.title,
  isPublished: p.isPublished,
  publishedAt: p.publishedAt,
  readingTime: p.readingTime,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  categories: (p.categories || []).map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
  tags: (p.tags || []).map((t) => ({ id: t.id, name: t.name, slug: t.slug })),
});

const INCLUDE_TAXONOMY = { categories: { select: { id: true, name: true, slug: true } }, tags: { select: { id: true, name: true, slug: true } } };

const send = (res, data, message, code = 200) => res.status(code).json(new ApiResponsive(code, data, message));

// ------------------------------------------------------------------------------------------
// ADMIN: posts
// ------------------------------------------------------------------------------------------

export const adminListPosts = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 15));
  const search = String(req.query.search || "").trim();
  const status = String(req.query.status || "");
  const where = {
    ...(search && { OR: [{ title: { contains: search, mode: "insensitive" } }, { slug: { contains: search, mode: "insensitive" } }] }),
    ...(status === "published" && { isPublished: true }),
    ...(status === "draft" && { isPublished: false }),
    ...(req.query.category && { categories: { some: { id: String(req.query.category) } } }),
    ...(req.query.tag && { tags: { some: { id: String(req.query.tag) } } }),
  };
  const [posts, total, published, drafts] = await Promise.all([
    prisma.blogPost.findMany({ where, include: INCLUDE_TAXONOMY, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.blogPost.count({ where }),
    prisma.blogPost.count({ where: { isPublished: true } }),
    prisma.blogPost.count({ where: { isPublished: false } }),
  ]);
  send(res, { posts: posts.map(postCard), pagination: { total, page, limit, pages: Math.ceil(total / limit) }, summary: { published, drafts, total: published + drafts } }, "Posts fetched");
});

export const adminGetPost = asyncHandler(async (req, res) => {
  const post = await prisma.blogPost.findUnique({ where: { id: req.params.id }, include: INCLUDE_TAXONOMY });
  if (!post) throw new ApiError(404, "Post not found");
  send(res, { post: { ...postCard(post), content: post.content, rawCoverImage: post.coverImage, metaTitle: post.metaTitle, metaDescription: post.metaDescription, keywords: post.keywords } }, "Post fetched");
});

async function postData(body, existing) {
  const title = str(body.title, 200);
  if (title === undefined && !existing) throw new ApiError(400, "Title is required");
  if (title === null) throw new ApiError(400, "Title is required");

  const data = {};
  if (title !== undefined) data.title = title;
  if (body.slug !== undefined && String(body.slug).trim()) {
    const slug = String(body.slug).trim().toLowerCase();
    await checkSlug("blogPost", slug, existing?.id);
    data.slug = slug;
  } else if (!existing) {
    data.slug = await uniqueSlug("blogPost", title);
  }
  if (body.summary !== undefined) data.summary = str(body.summary, 400);
  if (body.content !== undefined) {
    data.content = cleanContent(body.content);
    data.readingTime = readingTime(data.content);
    if (!plainText(data.content) && !/<img/i.test(data.content)) {
      if (body.isPublished) throw new ApiError(400, "Write some content before publishing");
    }
  } else if (!existing) {
    data.content = "";
  }
  if (body.coverImage !== undefined) data.coverImage = str(body.coverImage, 500);
  if (body.coverImageAlt !== undefined) data.coverImageAlt = str(body.coverImageAlt, 200);
  if (body.metaTitle !== undefined) data.metaTitle = str(body.metaTitle, 120);
  if (body.metaDescription !== undefined) data.metaDescription = str(body.metaDescription, 320);
  if (body.keywords !== undefined) data.keywords = str(body.keywords, 500);

  if (body.isPublished !== undefined) {
    data.isPublished = !!body.isPublished;
    if (data.isPublished && !existing?.publishedAt) data.publishedAt = body.publishedAt ? new Date(body.publishedAt) : new Date();
  }
  if (body.publishedAt && data.isPublished !== false) {
    const d = new Date(body.publishedAt);
    if (!isNaN(d)) data.publishedAt = d;
  }
  return data;
}

// "set" for updates, "connect" for creates (Prisma does not allow set on create)
const relations = (body, creating = false) => {
  const op = creating ? "connect" : "set";
  const ids = (v, max) => (Array.isArray(v) ? v : []).filter((id) => typeof id === "string").slice(0, max).map((id) => ({ id }));
  return {
    ...(body.categoryIds !== undefined && { categories: { [op]: ids(body.categoryIds, 5) } }),
    ...(body.tagIds !== undefined && { tags: { [op]: ids(body.tagIds, 15) } }),
  };
};

export const adminCreatePost = asyncHandler(async (req, res) => {
  const data = await postData(req.body, null);
  const post = await prisma.blogPost.create({
    data: { ...data, authorId: req.admin?.id || null, ...relations(req.body, true) },
    include: INCLUDE_TAXONOMY,
  });
  send(res, { post: postCard(post) }, "Post created", 201);
});

export const adminUpdatePost = asyncHandler(async (req, res) => {
  const existing = await prisma.blogPost.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, "Post not found");
  const data = await postData(req.body, existing);
  const post = await prisma.blogPost.update({ where: { id: existing.id }, data: { ...data, ...relations(req.body) }, include: INCLUDE_TAXONOMY });
  send(res, { post: postCard(post) }, "Post updated");
});

export const adminDeletePost = asyncHandler(async (req, res) => {
  const existing = await prisma.blogPost.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!existing) throw new ApiError(404, "Post not found");
  await prisma.blogPost.delete({ where: { id: existing.id } });
  send(res, {}, "Post deleted");
});

// Cover image / in-editor image upload
export const adminUploadImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "No image received");
  if (!/^image\/(png|jpe?g|webp|gif|avif)$/i.test(req.file.mimetype)) throw new ApiError(400, "Only PNG, JPG, WEBP, GIF or AVIF images are allowed");
  if (req.file.size > 5 * 1024 * 1024) throw new ApiError(400, "Image must be 5MB or smaller");
  const key = await processAndUploadImage(req.file, "blog");
  send(res, { key, url: getFileUrl(key) }, "Image uploaded", 201);
});

// ------------------------------------------------------------------------------------------
// ADMIN: categories + tags (same shape, so one implementation)
// ------------------------------------------------------------------------------------------

const taxonomy = (model, label) => {
  const data = (body, existing) => {
    const out = {};
    const name = str(body.name, 100);
    if ((name === undefined && !existing) || name === null) throw new ApiError(400, `${label} name is required`);
    if (name !== undefined) out.name = name;
    if (body.description !== undefined) out.description = str(body.description, 600);
    if (body.metaTitle !== undefined) out.metaTitle = str(body.metaTitle, 120);
    if (body.metaDescription !== undefined) out.metaDescription = str(body.metaDescription, 320);
    return out;
  };

  return {
    list: asyncHandler(async (req, res) => {
      const rows = await prisma[model].findMany({ orderBy: { name: "asc" }, include: { _count: { select: { posts: true } } } });
      send(res, { items: rows.map((r) => ({ ...r, postCount: r._count.posts, _count: undefined })) }, `${label}s fetched`);
    }),
    create: asyncHandler(async (req, res) => {
      const d = data(req.body, null);
      let slug;
      if (req.body.slug && String(req.body.slug).trim()) {
        slug = String(req.body.slug).trim().toLowerCase();
        await checkSlug(model, slug);
      } else {
        slug = await uniqueSlug(model, d.name);
      }
      const row = await prisma[model].create({ data: { ...d, slug } });
      send(res, { item: row }, `${label} created`, 201);
    }),
    update: asyncHandler(async (req, res) => {
      const existing = await prisma[model].findUnique({ where: { id: req.params.id } });
      if (!existing) throw new ApiError(404, `${label} not found`);
      const d = data(req.body, existing);
      if (req.body.slug !== undefined && String(req.body.slug).trim()) {
        const slug = String(req.body.slug).trim().toLowerCase();
        await checkSlug(model, slug, existing.id);
        d.slug = slug;
      }
      const row = await prisma[model].update({ where: { id: existing.id }, data: d });
      send(res, { item: row }, `${label} updated`);
    }),
    remove: asyncHandler(async (req, res) => {
      const existing = await prisma[model].findUnique({ where: { id: req.params.id }, select: { id: true } });
      if (!existing) throw new ApiError(404, `${label} not found`);
      await prisma[model].delete({ where: { id: existing.id } }); // posts stay; only the link is removed
      send(res, {}, `${label} deleted`);
    }),
  };
};

export const categoryAdmin = taxonomy("blogCategory", "Category");
export const tagAdmin = taxonomy("blogTag", "Tag");

// ------------------------------------------------------------------------------------------
// PUBLIC
// ------------------------------------------------------------------------------------------

const liveWhere = () => ({ isPublished: true, publishedAt: { lte: new Date() } });

export const publicListPosts = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 9));
  const search = String(req.query.search || "").trim().slice(0, 80);

  let category = null;
  let tag = null;
  if (req.query.category) category = await prisma.blogCategory.findUnique({ where: { slug: String(req.query.category) } });
  if (req.query.tag) tag = await prisma.blogTag.findUnique({ where: { slug: String(req.query.tag) } });
  if ((req.query.category && !category) || (req.query.tag && !tag)) throw new ApiError(404, "Not found");

  const where = {
    ...liveWhere(),
    ...(category && { categories: { some: { id: category.id } } }),
    ...(tag && { tags: { some: { id: tag.id } } }),
    ...(search && { OR: [{ title: { contains: search, mode: "insensitive" } }, { summary: { contains: search, mode: "insensitive" } }] }),
  };
  const [posts, total] = await Promise.all([
    prisma.blogPost.findMany({ where, include: INCLUDE_TAXONOMY, orderBy: { publishedAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.blogPost.count({ where }),
  ]);
  send(res, {
    posts: posts.map(postCard),
    pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    category: category && { name: category.name, slug: category.slug, description: category.description, metaTitle: category.metaTitle, metaDescription: category.metaDescription },
    tag: tag && { name: tag.name, slug: tag.slug, description: tag.description, metaTitle: tag.metaTitle, metaDescription: tag.metaDescription },
  }, "Posts fetched");
});

export const publicGetPost = asyncHandler(async (req, res) => {
  const post = await prisma.blogPost.findFirst({ where: { slug: req.params.slug, ...liveWhere() }, include: { ...INCLUDE_TAXONOMY, author: { select: { firstName: true, lastName: true } } } });
  if (!post) throw new ApiError(404, "Post not found");

  const related = await prisma.blogPost.findMany({
    where: {
      ...liveWhere(),
      id: { not: post.id },
      OR: [
        ...(post.categories.length ? [{ categories: { some: { id: { in: post.categories.map((c) => c.id) } } } }] : []),
        ...(post.tags.length ? [{ tags: { some: { id: { in: post.tags.map((t) => t.id) } } } }] : []),
      ],
    },
    include: INCLUDE_TAXONOMY,
    orderBy: { publishedAt: "desc" },
    take: 3,
  });

  res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  send(res, {
    post: {
      ...postCard(post),
      content: seoReady(post.content, post.title),
      metaTitle: post.metaTitle,
      metaDescription: post.metaDescription,
      keywords: post.keywords,
      author: post.author ? `${post.author.firstName} ${post.author.lastName}`.trim() : null,
    },
    related: related.map(postCard),
  }, "Post fetched");
});

const publicTaxonomy = (model) =>
  asyncHandler(async (req, res) => {
    const rows = await prisma[model].findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, description: true, _count: { select: { posts: { where: liveWhere() } } } },
    });
    res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    send(res, { items: rows.filter((r) => r._count.posts > 0).map((r) => ({ id: r.id, name: r.name, slug: r.slug, description: r.description, postCount: r._count.posts })) }, "OK");
  });

export const publicCategories = publicTaxonomy("blogCategory");
export const publicTags = publicTaxonomy("blogTag");

// slugs + dates for the sitemap
export const publicBlogSitemap = asyncHandler(async (req, res) => {
  const [posts, categories, tags] = await Promise.all([
    prisma.blogPost.findMany({ where: liveWhere(), select: { slug: true, updatedAt: true }, orderBy: { publishedAt: "desc" }, take: 5000 }),
    prisma.blogCategory.findMany({ where: { posts: { some: liveWhere() } }, select: { slug: true } }),
    prisma.blogTag.findMany({ where: { posts: { some: liveWhere() } }, select: { slug: true } }),
  ]);
  send(res, { posts, categories, tags }, "OK");
});
