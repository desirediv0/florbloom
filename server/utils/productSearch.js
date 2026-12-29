/** Words that say nothing about the product: "gifts for my wife" means "wife" */
const FILLER = new Set(["a", "an", "and", "for", "from", "gift", "gifts", "in", "my", "of", "on", "online", "or", "send", "the", "to", "with", "buy", "delivery"]);

/** The words to look for */
export const searchWords = (text) =>
  [...new Set(String(text || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word && !FILLER.has(word)))].slice(0, 8);

/** Other ways the same word can be written in the shop: roses/rose, lilies/lily, boxes/box, personalized/personalised */
export function formsOf(word) {
  if (/iz(e|es|ed|ing)$/.test(word)) return [word, word.replace(/iz(?=(e|es|ed|ing)$)/, "is")];
  if (word.length < 4) return [word];
  if (word.endsWith("ies")) return [word, `${word.slice(0, -3)}y`];
  if (/[^aeiou]y$/.test(word)) return [word, `${word.slice(0, -1)}ies`];
  if (/(x|ch|sh|ss)es$/.test(word)) return [word.slice(0, -2)];
  if (/[^s]s$/.test(word)) return [word.slice(0, -1)];
  return [word];
}

/**
 * Prisma filter: every word must be found in the product, but each can be in a different place,
 * so "birthday cake" finds a cake in the Birthday list. Empty when only filler words are left.
 */
export function productSearch(text) {
  const words = searchWords(text);
  if (!words.length) return {};
  const inForm = (form) => {
    const has = { contains: form, mode: "insensitive" };
    return [
      { name: has },
      // Short words such as "her" would match inside other words here
      ...(form.length > 3 ? [{ description: has }] : []),
      { categories: { some: { category: { name: has } } } },
      { subCategories: { some: { subCategory: { name: has, isActive: true } } } },
      { brand: { name: has } },
      { tags: { hasSome: [form, `${form}s`] } },
    ];
  };
  return { AND: words.map((word) => ({ OR: formsOf(word).flatMap(inForm) })) };
}
