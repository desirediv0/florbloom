/**
 * 30 demo products with prices close to other Delhi gift shops. Names and texts are our own.
 *   npm run seed:catalogue
 * Safe to run again: existing products keep what was changed in the admin. A product shows an
 * illustration until client/public/demo/<slug without "demo-">.webp exists; run it again
 * after adding photos. The first run hides the 14 products from seedStore.js.
 * Remove all demo products before launch with:  npm run seed:store -- --remove-demo
 */
import { existsSync } from "fs";
import { prisma } from "../config/db.js";
import { cleanSettings } from "../utils/personalisation.js";

const OLD_DEMO = [
  "blush-rose-bouquet", "white-lily-vase", "lavender-orchid", "chocolate-truffle-cake", "lotus-garden-bouquet", "sunny-day-bouquet", "white-wedding-bouquet",
  "lilac-drip-cake", "rubber-plant", "blush-pot-plant", "heart-mug-blooms", "midnight-rose-box", "lotus-hatbox", "meadow-vase",
].map((s) => `demo-${s}`);

// [slug, name, category, illustration, price, sale price, lists, description]
const PRODUCTS = [
  ["six-pink-roses", "Six Pink Roses", "flowers", "bouquet-blush", 499, 399, "roses thank-you get-well-soon friends for-her", "Six soft pink roses with fresh greens, wrapped in paper. A small gift that still feels considered."],
  ["dozen-red-roses", "Dozen Red Roses", "flowers", "bouquet-blush", 899, 749, "roses love-and-romance anniversary wife for-her", "Twelve long-stem red roses, hand-tied with ribbon."],
  ["pastel-rose-bouquet", "Pastel Rose Bouquet", "flowers", "bouquet-blush", 1299, null, "roses birthday thank-you for-her parents", "Cream, peach and blush roses gathered in a full, round bouquet."],
  ["fifty-red-roses", "Fifty Red Roses", "flowers", "bouquet-blush", 2799, 2499, "roses love-and-romance anniversary wife", "Fifty red roses in one generous bouquet, for proposals and big anniversaries."],
  ["orchid-stems", "Purple Orchid Bouquet", "flowers", "bouquet-lilac", 899, 799, "orchids congratulations thank-you boss for-her", "Purple orchid stems with greens. They stay fresh for longer than most cut flowers."],
  ["white-lily-bouquet", "White Lily Bouquet", "flowers", "vase-lily", 1199, null, "lilies get-well-soon thank-you parents", "Fragrant white lilies, sent partly in bud so they open over the next few days."],
  ["sunflower-bouquet", "Sunflower Bouquet", "flowers", "bouquet-sunny", 999, 899, "mixed-bouquets congratulations get-well-soon friends for-him", "Bright sunflowers tied with leafy stems, to cheer up any desk or bedside."],
  ["tulip-bouquet", "Tulip Bouquet", "flowers", "bouquet-lilac", 1899, 1699, "mixed-bouquets birthday love-and-romance wife for-her", "Ten seasonal tulips, wrapped simply so the colour does the talking."],
  ["garden-vase", "Garden Flowers in a Vase", "flowers", "vase", 1799, null, "mixed-bouquets housewarming thank-you parents boss", "A loose mix of seasonal flowers, arranged and delivered in a glass vase."],
  ["wedding-day-bouquet", "Wedding Day Bouquet", "flowers", "bouquet-white", 3999, null, "mixed-bouquets wedding", "White and blush flowers in a classic bridal shape, finished with satin ribbon."],

  ["chocolate-fudge-cake", "Chocolate Fudge Cake", "cakes", "cake-truffle", 649, 599, "chocolate-cakes birthday anniversary for-him husband", "Moist chocolate sponge layered with fudge and covered in dark chocolate cream."],
  ["red-velvet-cake", "Red Velvet Cake", "cakes", "cake-lilac", 799, 749, "tiered-cakes love-and-romance anniversary wife for-her", "Red cocoa sponge with smooth cream cheese frosting."],
  ["fresh-berry-cake", "Fresh Berry Cake", "cakes", "cake-lilac", 899, null, "fruit-cakes birthday thank-you parents for-her", "Vanilla sponge and light cream under a layer of berries."],
  ["strawberry-cream-cake", "Strawberry Cream Cake", "cakes", "cake-lilac", 749, 699, "fruit-cakes birthday friends for-her", "Whipped cream and strawberries between layers of soft vanilla sponge."],
  ["birthday-candle-cake", "Birthday Celebration Cake", "cakes", "cake-lilac", 699, 549, "tiered-cakes birthday friends parents", "A cheerful vanilla cream cake, with candles in the box."],
  ["cupcake-box", "Box of Six Cupcakes", "cakes", "cake-lilac", 599, null, "chocolate-cakes birthday thank-you friends boss", "Six cupcakes with swirled frosting, easy to share at work."],
  ["wedding-tier-cake", "Floral Celebration Cake", "cakes", "cake-truffle", 4299, null, "tiered-cakes wedding anniversary birthday", "A 3 kg vanilla cake draped in pink cream and dressed with flowers. Choose the number on top: an age or a year."],

  ["succulent-pot", "Little Succulent", "plants", "plant-blush", 349, 299, "desk-plants thank-you friends boss", "A small succulent in a pot. It needs bright light and very little water."],
  ["snake-plant", "Snake Plant", "plants", "plant", 499, 449, "indoor-plants housewarming for-him boss", "Upright, striped and hard to kill. It copes with low light and missed waterings."],
  ["cactus-trio", "Trio of Cacti", "plants", "plant-blush", 699, 599, "desk-plants housewarming congratulations friends", "Three different cacti in matching pots for a window or shelf."],
  ["leafy-house-plant", "Leafy House Plant", "plants", "plant", 1099, 949, "indoor-plants housewarming congratulations parents", "A full, medium-sized green plant that fills an empty corner."],
  ["bonsai-tree", "Bonsai Tree", "plants", "plant", 1799, null, "indoor-plants congratulations thank-you parents husband", "A shaped miniature tree in a shallow pot, with a care card."],

  ["photo-mug", "Personalised Photo Mug", "personalised", "mug", 349, 299, "mugs birthday friends for-him husband", "A ceramic mug printed with your photo and a name."],
  ["name-cushion", "Personalised Cushion", "personalised", "mug", 599, 499, "photo-gifts love-and-romance housewarming wife parents", "A soft cushion printed with your photo or a short message."],
  ["photo-frame", "Framed Photo", "personalised", "mug", 899, 799, "photo-gifts anniversary wedding parents husband", "Your photo, printed and framed, ready to stand on a table."],
  ["memory-gift-box", "Memory Gift Box", "personalised", "mug", 1499, null, "photo-gifts birthday anniversary for-her for-him", "A gift box with your photos, a note and a small sweet treat."],

  ["luxe-peony-bouquet", "Luxe Peony Bouquet", "luxe", "bouquet-white", 4499, null, "anniversary love-and-romance wife for-her", "Seasonal peonies, cut in bud and wrapped in layers of soft paper."],
  ["luxe-rose-arrangement", "Luxe Rose Bouquet", "luxe", "hatbox-red", 3499, 2999, "anniversary birthday wife boss", "Cream and blush roses set close together in a round, hand-tied bouquet."],
  ["luxe-white-vase", "Luxe Peony Vase", "luxe", "vase-lily", 2499, null, "wedding housewarming parents boss", "White and blush peonies, arranged loosely in a plain white vase."],
  ["luxe-grand-bouquet", "Luxe Grand Hatbox", "luxe", "hatbox-luxe", 5999, null, "wedding anniversary love-and-romance wife", "Our largest arrangement: roses and fine purple blooms in a tall pink hatbox."],
];

const PHOTO_ADD_ONS = ["demo-addon-chocolates", "demo-addon-teddy", "demo-addon-candle"];

// Home page slides, added only while there are no banners in the admin
const BANNERS = [
  ["flowers", "Flowers that arrive at the hour you choose", "Same-day, midnight and fixed-time delivery in Delhi and Gurugram."],
  ["cakes", "The cake and the bouquet, together", "Add both to one order and they reach the door in the same time slot."],
  ["luxe", "Luxe, for the days that matter most", "Peonies, roses and grand hatboxes for weddings and anniversaries."],
];

const text = (label, max, required = false) => ({ label, max, required });
const photos = (max) => ({ on: true, min: 1, max, shape: "square" });
const FONTS = { on: true, items: ["elegant", "handwritten", "classic", "playful"] };
const COLORS = { on: true, items: [{ name: "Gold", hex: "#A8791F" }, { name: "Plum", hex: "#4A2B78" }, { name: "Berry", hex: "#A32552" }] };
const cake = (flavours) => ({
  texts: { on: true, items: [text("Message on the cake", 30)] },
  ...(flavours && { choices: { on: true, items: [{ label: "Flavour", options: flavours }] } }),
});
const PERSONALISE = {
  "photo-mug": { texts: { on: true, items: [text("Name on the mug", 12)] }, fonts: FONTS, colors: COLORS, photos: photos(1) },
  "name-cushion": { texts: { on: true, items: [text("Name or message", 30)] }, fonts: FONTS, colors: COLORS, photos: photos(1) },
  "photo-frame": { photos: photos(1) },
  "memory-gift-box": { texts: { on: true, items: [text("Note in the box", 60)] }, photos: photos(5), link: { on: true, label: "Song or video link for a QR code" } },
  "wedding-tier-cake": { texts: { on: true, items: [text("Number on top", 3), text("Message on the cake", 30)] } },
  "chocolate-fudge-cake": cake(["Dark chocolate", "Chocolate hazelnut", "Black forest"]),
  "red-velvet-cake": cake(),
  "fresh-berry-cake": cake(["Vanilla", "Mango", "Pineapple"]),
  "strawberry-cream-cake": cake(),
  "birthday-candle-cake": cake(["Vanilla", "Butterscotch", "Pineapple"]),
};
const WEIGHTED = ["chocolate-fudge-cake", "red-velvet-cake", "fresh-berry-cake", "strawberry-cream-cake", "birthday-candle-cake"];
const BADGES = {
  "Best Seller": ["dozen-red-roses", "chocolate-fudge-cake", "photo-mug", "snake-plant"],
  "New Arrival": ["tulip-bouquet", "memory-gift-box", "fresh-berry-cake"],
  "Same Day": ["six-pink-roses", "sunflower-bouquet", "birthday-candle-cake"],
  Luxe: ["luxe-peony-bouquet", "luxe-rose-arrangement", "luxe-white-vase", "luxe-grand-bouquet"],
};

const photoOf = (name) => (existsSync(new URL(`../../client/public/demo/${name}.webp`, import.meta.url)) ? `/demo/${name}.webp` : null);
const usePhoto = async (productId, name) => {
  const url = photoOf(name);
  // Only illustrations are replaced, never a picture uploaded in the admin
  if (url) await prisma.productImage.updateMany({ where: { productId, url: { startsWith: "/art/" } }, data: { url } });
};

const categories = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
const subs = Object.fromEntries((await prisma.subCategory.findMany()).map((s) => [s.slug, s.id]));
const addOns = await prisma.product.findMany({ where: { visibility: "ADDON", isActive: true, slug: { startsWith: "demo-addon-" } }, orderBy: { createdAt: "asc" }, select: { id: true } });

const valueIds = async (name, values) => {
  const attr = (await prisma.attribute.findFirst({ where: { name } })) || (await prisma.attribute.create({ data: { name, inputType: "select" } }));
  return Promise.all(values.map(async (value) => {
    const key = { attributeId: attr.id, value };
    return (await prisma.attributeValue.upsert({ where: { attributeId_value: key }, update: {}, create: key })).id;
  }));
};
const FACTORS = [1, 1.8, 3.4];
const weightIds = await valueIds("Weight", ["500 g", "1 kg", "2 kg"]);
const eggIds = await valueIds("Egg or eggless", ["Eggless", "With egg"]);
const cakePrice = (price, factor, withEgg) => (price == null ? null : Math.round((price * factor) / 10) * 10 - 1 - (withEgg ? 50 : 0));

const variantsOf = (name, sku, price, salePrice) => {
  if (!WEIGHTED.includes(name)) return [{ sku, price, salePrice, quantity: 50 }];
  return FACTORS.flatMap((factor, w) => eggIds.map((eggId, e) => ({
    sku: `${sku}-${w + 1}${e ? "E" : ""}`, quantity: 50, price: cakePrice(price, factor, e), salePrice: cakePrice(salePrice, factor, e),
    attributes: { create: [{ attributeValueId: weightIds[w] }, { attributeValueId: eggId }] },
  })));
};

let created = 0;
for (const [name, title, category, art, price, salePrice, lists, description] of PRODUCTS) {
  const slug = `demo-${name}`;
  let product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  if (!product) {
    product = await prisma.product.create({
      data: {
        slug, name: title, description, featured: true, hasVariants: WEIGHTED.includes(name),
        ...(PERSONALISE[name] && { personalisation: cleanSettings(PERSONALISE[name]) }),
        variants: { create: variantsOf(name, slug.toUpperCase(), price, salePrice) },
        categories: { create: { categoryId: categories[category], isPrimary: true } },
        subCategories: { create: lists.split(" ").filter((s) => subs[s]).map((s) => ({ subCategoryId: subs[s] })) },
        images: { create: { url: `/art/product-${art}.webp`, alt: title, isPrimary: true } },
      },
    });
    await prisma.productAddOn.createMany({ data: addOns.map((a, position) => ({ productId: product.id, addOnId: a.id, position })) });
    for (const [label, names] of Object.entries(BADGES)) {
      const badge = names.includes(name) && (await prisma.badge.findFirst({ where: { text: label } }));
      if (badge) await prisma.badge.update({ where: { id: badge.id }, data: { products: { create: { productId: product.id } } } });
    }
    created++;
  }
  await usePhoto(product.id, name);
}
for (const slug of PHOTO_ADD_ONS) {
  const addOn = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  if (addOn) await usePhoto(addOn.id, slug.replace("demo-", ""));
}
// Categories, occasions and people without a picture get a demo photo (list-<slug>.webp)
for (const model of [prisma.category, prisma.subCategory]) {
  for (const { id, slug } of await model.findMany({ where: { image: null } })) {
    const image = photoOf(`list-${slug}`);
    if (image) await model.update({ where: { id }, data: { image } });
  }
}
if (photoOf("banner-flowers") && (await prisma.banner.count()) === 0) {
  await prisma.banner.createMany({
    data: BANNERS.map(([name, title, subtitle], position) => ({ title, subtitle, position, link: `/category/${name}`, desktopImage: `/demo/banner-${name}.webp`, mobileImage: `/demo/banner-${name}-mobile.webp` })),
  });
}
if (created) {
  const { count } = await prisma.product.updateMany({ where: { slug: { in: OLD_DEMO }, isActive: true }, data: { isActive: false } });
  console.log(`${count} older demo products hidden.`);
}
console.log(`${created} products added, ${PRODUCTS.filter(([n]) => photoOf(n)).length} of ${PRODUCTS.length} have a photo.`);
await prisma.$disconnect();
process.exit(0);
