import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { CARD, IN_STORE, productCards } from "../utils/productCards.js";
import { formsOf, productSearch, searchWords } from "../utils/productSearch.js";

const MAX_POPULAR = 10;
const SUGGESTIONS = 5;

const popular = async () => (await prisma.popularSearch.findMany({ orderBy: { position: "asc" } })).map((p) => p.text);

/** GET /api/public/popular-searches */
export const getPopularSearches = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponsive(200, { searches: await popular() }, "Popular searches fetched"));
});

/** GET /api/public/search-suggestions?q=  The best few products while the customer types */
export const getSearchSuggestions = asyncHandler(async (req, res) => {
  const words = searchWords(String(req.query.q || "").slice(0, 100));
  if (!words.length) return res.status(200).json(new ApiResponsive(200, { products: [], total: 0 }, "Nothing to search"));

  const where = { ...IN_STORE, ...productSearch(words.join(" ")) };
  const [total, found] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 30,
      select: CARD,
    }),
  ]);
  // Products with the words in their name come first
  const inName = (p) => words.filter((w) => formsOf(w).some((form) => p.name.toLowerCase().includes(form))).length;
  const best = found.sort((a, b) => inName(b) - inName(a)).slice(0, SUGGESTIONS);
  const products = await productCards(best);
  res.status(200).json(new ApiResponsive(200, { products, total }, "Suggestions fetched"));
});

/** GET /api/admin/popular-searches  With the number of products each one finds */
export const getAdminPopularSearches = asyncHandler(async (req, res) => {
  const texts = await popular();
  const searches = await Promise.all(texts.map(async (text) => ({ text, products: await prisma.product.count({ where: { ...IN_STORE, ...productSearch(text) } }) })));
  res.status(200).json(new ApiResponsive(200, { searches, max: MAX_POPULAR }, "Popular searches fetched"));
});

/** PUT /api/admin/popular-searches  { searches: [text] }  Replaces the whole list */
export const setPopularSearches = asyncHandler(async (req, res) => {
  if (!Array.isArray(req.body.searches)) throw new ApiError(400, "Send the list of searches");
  const seen = new Set();
  const texts = req.body.searches
    .map((text) => String(text ?? "").trim().replace(/\s+/g, " "))
    .filter((text) => text && !seen.has(text.toLowerCase()) && seen.add(text.toLowerCase()));
  if (texts.length > MAX_POPULAR) throw new ApiError(400, `Add up to ${MAX_POPULAR} searches`);
  if (texts.some((text) => text.length > 40)) throw new ApiError(400, "Each search can be up to 40 characters");
  await prisma.$transaction([
    prisma.popularSearch.deleteMany(),
    prisma.popularSearch.createMany({ data: texts.map((text, position) => ({ text, position })) }),
  ]);
  res.status(200).json(new ApiResponsive(200, null, "Popular searches saved"));
});
