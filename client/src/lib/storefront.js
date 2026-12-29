/**
 * How the admin's categories map to the header and home page.
 * "Occasions" and "Gifts For" are ordinary categories whose sub-categories become the
 * occasion cards and the people row. Everything else is a shop category.
 */
const OCCASIONS = "occasions";
const GIFTS_FOR = "gifts-for";
const SHOP_ORDER = ["flowers", "cakes", "plants", "personalised", "luxe"];
const OCCASION_ORDER = ["birthday", "anniversary", "wedding", "love-and-romance", "housewarming", "congratulations", "thank-you", "get-well-soon"];
const PEOPLE_ORDER = ["for-her", "for-him", "wife", "husband", "parents", "friends", "boss"];

const byOrder = (order) => (a, b) => {
  const [i, j] = [order.indexOf(a.slug), order.indexOf(b.slug)].map((n) => (n < 0 ? order.length : n));
  return i - j || a.name.localeCompare(b.name);
};

export function splitCategories(categories = []) {
  const children = (slug, order) => [...(categories.find((c) => c.slug === slug)?.subCategories || [])].sort(byOrder(order));
  return {
    shop: categories.filter((c) => ![OCCASIONS, GIFTS_FOR].includes(c.slug)).sort(byOrder(SHOP_ORDER)),
    occasions: children(OCCASIONS, OCCASION_ORDER),
    people: children(GIFTS_FOR, PEOPLE_ORDER),
  };
}

// Illustration and background colour used until a photo is uploaded in the admin
const LOOKS = {
  flowers: ["bouquet-lilac", "bg-bloom-lilac"],
  cakes: ["cake-truffle", "bg-bloom-blush"],
  plants: ["plant", "bg-bloom-sage"],
  personalised: ["mug", "bg-bloom-butter"],
  luxe: ["hatbox-red", "bg-bloom-lilac"],
  birthday: ["cake-lilac", "bg-bloom-blush"],
  anniversary: ["hatbox-red", "bg-bloom-lilac"],
  wedding: ["bouquet-white", "bg-bloom-sage"],
  "love-and-romance": ["bouquet-blush", "bg-bloom-rose"],
  housewarming: ["plant-blush", "bg-bloom-butter"],
  congratulations: ["bouquet-sunny", "bg-bloom-lilac"],
  "thank-you": ["vase", "bg-bloom-blush"],
  "get-well-soon": ["vase-lily", "bg-bloom-butter"],
  "for-her": ["bloom-peony", "bg-bloom-blush"],
  "for-him": ["bloom-anemone", "bg-bloom-lilac"],
  wife: ["bloom-rose", "bg-bloom-rose"],
  husband: ["bloom-plum", "bg-bloom-lilac"],
  parents: ["bloom-hydrangea", "bg-bloom-sage"],
  friends: ["bloom-daisy", "bg-bloom-butter"],
  boss: ["bloom-lily", "bg-bloom-sage"],
};
const DEFAULT_LOOK = ["bloom-lotus", "bg-bloom-lilac"];

export function lookOf(item) {
  const [art, tint] = LOOKS[item.slug] || DEFAULT_LOOK;
  return { src: item.image || `/art/${art}.webp`, tint, isPhoto: Boolean(item.image) };
}
