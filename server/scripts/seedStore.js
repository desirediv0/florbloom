/**
 * Creates the store's categories, the Occasions and Gifts For lists used on the home
 * page, and demo products. Existing rows are left as they are, so it is safe to run again.
 *   npm run seed:store
 * Remove the demo products later with:  npm run seed:store -- --remove-demo
 */
import { prisma } from "../config/db.js";

const CATEGORIES = {
  flowers: ["Flowers", ["Roses", "Lilies", "Orchids", "Mixed Bouquets"]],
  cakes: ["Cakes", ["Chocolate Cakes", "Fruit Cakes", "Tiered Cakes"]],
  plants: ["Plants", ["Indoor Plants", "Desk Plants"]],
  personalised: ["Personalised", ["Mugs", "Photo Gifts"]],
  luxe: ["Luxe", []],
  occasions: ["Occasions", ["Birthday", "Anniversary", "Wedding", "Love & Romance", "Housewarming", "Congratulations", "Get Well Soon", "Thank You"]],
  "gifts-for": ["Gifts For", ["For Her", "For Him", "Wife", "Husband", "Parents", "Friends", "Boss"]],
};
const toSlug = (name) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-");

// [slug, name, category, picture, price, sale price, lists, description]
const DEMO = [
  ["demo-blush-rose-bouquet", "Blush Rose Bouquet", "flowers", "bouquet-blush", 1299, null, "roses birthday anniversary love-and-romance for-her wife", "Blush and berry roses with white anemones, hand-tied in soft paper."],
  ["demo-white-lily-vase", "White Lily Vase", "flowers", "vase-lily", 1799, null, "lilies get-well-soon thank-you parents boss", "White and blush lilies with daisies, arranged in a glass vase."],
  ["demo-lavender-orchid", "Lavender Hydrangea", "flowers", "hydrangea", 2499, 2199, "mixed-bouquets thank-you for-her parents", "A full head of lavender hydrangea with fresh leaves."],
  ["demo-chocolate-truffle-cake", "Chocolate Truffle Cake", "cakes", "cake-truffle", 899, null, "chocolate-cakes birthday anniversary for-him friends husband", "Two tiers of chocolate truffle with a blush glaze and fresh flowers."],
  ["demo-lotus-garden-bouquet", "Lotus Garden Bouquet", "flowers", "bouquet-lilac", 1899, 1699, "mixed-bouquets birthday congratulations for-her wife friends", "Lilac, plum and white blooms with a butter-yellow daisy."],
  ["demo-sunny-day-bouquet", "Sunny Day Bouquet", "flowers", "bouquet-sunny", 1199, null, "mixed-bouquets congratulations get-well-soon thank-you friends for-him", "Yellow daisies and peach roses to brighten a room."],
  ["demo-white-wedding-bouquet", "White Wedding Bouquet", "flowers", "bouquet-white", 2299, null, "mixed-bouquets wedding anniversary wife", "White peonies, roses and lilies in sage paper."],
  ["demo-lilac-drip-cake", "Lilac Drip Cake", "cakes", "cake-lilac", 1499, 1349, "tiered-cakes birthday wedding for-her friends", "Vanilla sponge with a lilac glaze and flowers on top."],
  ["demo-rubber-plant", "Rubber Plant in Purple Pot", "plants", "plant", 799, null, "indoor-plants housewarming thank-you boss for-him", "An easy indoor plant in a glazed purple pot."],
  ["demo-blush-pot-plant", "Leafy Plant in Blush Pot", "plants", "plant-blush", 649, 549, "desk-plants housewarming congratulations parents", "A small leafy plant for a desk or window."],
  ["demo-heart-mug-blooms", "Heart Mug with Blooms", "personalised", "mug", 999, null, "mugs love-and-romance birthday husband wife boss", "A keepsake mug filled with fresh flowers."],
  ["demo-midnight-rose-box", "Midnight Rose Box", "luxe", "hatbox-red", 4999, null, "anniversary love-and-romance wife for-her", "Berry and blush roses in a deep purple hatbox with a gold bow."],
  ["demo-lotus-hatbox", "Lotus Hatbox", "luxe", "hatbox-luxe", 5499, null, "wedding anniversary parents boss", "Lotus blooms, plum roses and white peonies in a lilac hatbox."],
  ["demo-meadow-vase", "Meadow Vase", "flowers", "vase", 1599, null, "mixed-bouquets housewarming get-well-soon friends", "A loose, just-picked mix of seven flowers in a lilac vase."],
];

// Extras offered next to every demo product: [slug, name, picture, price, sale price, description]
const DEMO_ADD_ONS = [
  ["demo-addon-chocolates", "Box of 9 Chocolates", "chocolates", 299, null, "Nine assorted chocolates in a lilac box."],
  ["demo-addon-teddy", "Little Teddy", "teddy", 349, null, "A soft 6 inch teddy with a purple bow."],
  ["demo-addon-candle", "Lavender Candle", "candle", 249, 199, "A scented candle in a glass jar."],
  ["demo-addon-balloons", "Set of 5 Balloons", "balloons", 199, null, "Lilac, blush and butter balloons on ribbons."],
  ["demo-addon-birthday-card", "Pop-up Birthday Card", "popup-card", 149, null, "A folded card with paper flowers inside."],
];

if (process.argv.includes("--remove-demo")) {
  const { count } = await prisma.product.updateMany({ where: { slug: { startsWith: "demo-" } }, data: { isActive: false } });
  console.log(`${count} demo products hidden from the store. Delete them in the admin if you no longer need them.`);
  await prisma.$disconnect();
  process.exit(0);
}

const subs = {};
const cats = {};
for (const [slug, [name, children]] of Object.entries(CATEGORIES)) {
  cats[slug] = await prisma.category.upsert({ where: { slug }, update: {}, create: { slug, name } });
  for (const child of children) {
    const data = { categoryId: cats[slug].id, slug: toSlug(child) };
    subs[data.slug] = await prisma.subCategory.upsert({ where: { categoryId_slug: data }, update: {}, create: { ...data, name: child } });
  }
}

for (const [slug, name, category, art, price, salePrice, lists, description] of DEMO) {
  const existing = await prisma.product.findUnique({ where: { slug }, include: { images: true, variants: true } });
  if (existing?.images.length) continue;
  const product = existing
    ? await prisma.product.update({ where: { slug }, data: { name, description, featured: true } })
    : await prisma.product.create({
        data: {
          slug, name, description, featured: true,
          variants: { create: { sku: slug.toUpperCase(), price, quantity: 50 } },
          categories: { create: { categoryId: cats[category].id, isPrimary: true } },
        },
      });
  if (salePrice) await prisma.productVariant.updateMany({ where: { productId: product.id }, data: { salePrice } });
  await prisma.productImage.create({ data: { productId: product.id, url: `/art/product-${art}.webp`, alt: name, isPrimary: true } });
  await prisma.productSubCategory.createMany({
    data: lists.split(" ").map((s) => ({ productId: product.id, subCategoryId: subs[s].id })),
    skipDuplicates: true,
  });
}
const addOnIds = [];
for (const [slug, name, art, price, salePrice, description] of DEMO_ADD_ONS) {
  const addOn = await prisma.product.upsert({
    where: { slug },
    update: {},
    create: {
      slug, name, description, visibility: "ADDON",
      variants: { create: { sku: slug.toUpperCase(), price, salePrice, quantity: 50 } },
      images: { create: { url: `/art/product-${art}.webp`, alt: name, isPrimary: true } },
    },
  });
  addOnIds.push(addOn.id);
}
// Only products without add-ons, so choices made in the admin stay as they are
const withoutAddOns = await prisma.product.findMany({ where: { slug: { in: DEMO.map(([slug]) => slug) }, addOns: { none: {} } }, select: { id: true } });
await prisma.productAddOn.createMany({
  data: withoutAddOns.flatMap((p) => addOnIds.map((addOnId, position) => ({ productId: p.id, addOnId, position }))),
});

console.log(`Categories: ${await prisma.category.count()}, sub-categories: ${await prisma.subCategory.count()}, products: ${await prisma.product.count()}`);
await prisma.$disconnect();
process.exit(0);
