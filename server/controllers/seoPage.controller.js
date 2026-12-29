import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../config/db.js";
import { cleanContent, seoReady, str, uniqueSlug, checkSlug } from "./blog.controller.js";

const send = (res, data, message, code = 200) => res.status(code).json(new ApiResponsive(code, data, message));
const INCLUDE = { category: { select: { id: true, name: true, slug: true } } };

const cleanFaqs = (v) => {
  if (!Array.isArray(v)) return [];
  return v
    .map((f) => ({ question: String(f?.question || "").trim().slice(0, 300), answer: String(f?.answer || "").trim().slice(0, 2000) }))
    .filter((f) => f.question && f.answer)
    .slice(0, 30);
};

async function buildData(body, id) {
  const title = str(body.title, 200);
  if (!title) throw new ApiError(400, "Page title is required");
  let slug = str(body.slug, 160);
  if (slug) await checkSlug("seoPage", slug, id);
  else slug = await uniqueSlug("seoPage", title, id);

  let categoryId = body.categoryId || null;
  if (categoryId) {
    const c = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!c) throw new ApiError(400, "Linked category not found");
  }
  return {
    title,
    slug,
    categoryId,
    description: cleanContent(body.description) || null,
    additionalContent: cleanContent(body.additionalContent) || null,
    faqs: cleanFaqs(body.faqs),
    metaTitle: str(body.metaTitle, 120),
    metaDescription: str(body.metaDescription, 320),
    keywords: str(body.keywords, 500),
    isActive: body.isActive === undefined ? true : !!body.isActive,
  };
}

// ---------------- admin ----------------
export const adminList = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 15));
  const search = String(req.query.search || "").trim();
  const where = search
    ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { slug: { contains: search, mode: "insensitive" } }] }
    : {};
  const [items, total] = await Promise.all([
    prisma.seoPage.findMany({
      where, include: INCLUDE, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit,
    }),
    prisma.seoPage.count({ where }),
  ]);
  send(res, {
    pages: items.map(({ description, additionalContent, ...p }) => p),
    pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) },
  }, "Pages fetched");
});

export const adminGet = asyncHandler(async (req, res) => {
  const page = await prisma.seoPage.findUnique({ where: { id: req.params.id }, include: INCLUDE });
  if (!page) throw new ApiError(404, "Page not found");
  send(res, { page }, "Page fetched");
});

export const adminCreate = asyncHandler(async (req, res) => {
  const page = await prisma.seoPage.create({ data: await buildData(req.body), include: INCLUDE });
  send(res, { page }, "Page created", 201);
});

export const adminUpdate = asyncHandler(async (req, res) => {
  const exists = await prisma.seoPage.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!exists) throw new ApiError(404, "Page not found");
  const page = await prisma.seoPage.update({ where: { id: req.params.id }, data: await buildData(req.body, req.params.id), include: INCLUDE });
  send(res, { page }, "Page updated");
});

export const adminDelete = asyncHandler(async (req, res) => {
  const exists = await prisma.seoPage.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!exists) throw new ApiError(404, "Page not found");
  await prisma.seoPage.delete({ where: { id: req.params.id } });
  send(res, null, "Page deleted");
});

// ---------------- public ----------------
export const publicGet = asyncHandler(async (req, res) => {
  const p = await prisma.seoPage.findFirst({ where: { slug: String(req.params.slug), isActive: true }, include: INCLUDE });
  if (!p) throw new ApiError(404, "Page not found");
  send(res, {
    page: {
      id: p.id, title: p.title, slug: p.slug, category: p.category,
      description: seoReady(p.description, p.title),
      additionalContent: seoReady(p.additionalContent, p.title),
      faqs: p.faqs || [],
      metaTitle: p.metaTitle, metaDescription: p.metaDescription, keywords: p.keywords,
      updatedAt: p.updatedAt,
    },
  }, "Page fetched");
});

export const publicSitemap = asyncHandler(async (req, res) => {
  const items = await prisma.seoPage.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } });
  send(res, { items }, "OK");
});
