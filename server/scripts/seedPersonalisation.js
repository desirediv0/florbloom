/**
 * Example badges, personalisation and cake variants on the demo products.
 *   npm run seed:personalise
 * Only fills in what is missing, so it never changes what was set in the admin.
 */
import { prisma } from "../config/db.js";
import { cleanSettings } from "../utils/personalisation.js";

const BADGES = [
  ["Best Seller", "#2A1B40", "#FFFFFF", ["demo-blush-rose-bouquet", "demo-chocolate-truffle-cake"]],
  ["New Arrival", "#DCE8D7", "#2A1B40", ["demo-meadow-vase", "demo-heart-mug-blooms"]],
  ["Same Day", "#FBEBC2", "#2A1B40", ["demo-sunny-day-bouquet", "demo-blush-rose-bouquet"]],
  ["Luxe", "#F7F3FC", "#6B46A8", ["demo-midnight-rose-box", "demo-lotus-hatbox"]],
  ["Limited Edition", "#A32552", "#FFFFFF", ["demo-lotus-hatbox"]],
];

const text = (label, max, required = false) => ({ label, max, required });
const FOILS = [{ name: "Gold", hex: "#A8791F" }, { name: "Plum", hex: "#4A2B78" }, { name: "Berry", hex: "#A32552" }];
const CAKE = (flavours) => ({
  texts: { on: true, items: [text("Message on the cake", 30)] },
  choices: { on: true, items: [{ label: "Flavour", options: flavours }] },
});
const SETTINGS = {
  "demo-heart-mug-blooms": {
    texts: { on: true, items: [text("Name on the mug", 12, true)] },
    fonts: { on: true, items: ["elegant", "handwritten", "classic", "playful"] },
    colors: { on: true, items: FOILS },
    choices: { on: true, items: [{ label: "Theme", options: ["Name", "Initials", "Monogram", "Caricature"] }] },
    photos: { on: true, min: 1, max: 3, shape: "square" },
    link: { on: true, label: "Song or video link for a QR code" },
    preview: { on: true, x: 48, y: 73, size: 7 },
  },
  "demo-lotus-hatbox": {
    texts: { on: true, items: [text("Ribbon text", 20)] },
    fonts: { on: true, items: ["elegant", "classic", "modern"] },
    colors: { on: true, items: FOILS },
  },
  "demo-chocolate-truffle-cake": CAKE(["Chocolate truffle", "Chocolate hazelnut", "Black forest"]),
  "demo-lilac-drip-cake": CAKE(["Vanilla", "Strawberry", "Butterscotch", "Pineapple"]),
};

const newBadges = (await prisma.badge.count()) === 0 ? BADGES : [];
for (const [label, bgColor, textColor, slugs] of newBadges) {
  const products = await prisma.product.findMany({ where: { slug: { in: slugs } }, select: { id: true } });
  await prisma.badge.create({ data: { text: label, bgColor, textColor, products: { create: products.map((p) => ({ productId: p.id })) } } });
}

for (const [slug, settings] of Object.entries(SETTINGS)) {
  const product = await prisma.product.findUnique({ where: { slug } });
  if (product && !product.personalisation) await prisma.product.update({ where: { slug }, data: { personalisation: cleanSettings(settings) } });
}

/* Cakes: weight and egg change the price, so each combination is a variant */
const attribute = async (name, values) => {
  const attr = (await prisma.attribute.findFirst({ where: { name } })) || (await prisma.attribute.create({ data: { name, inputType: "select" } }));
  const ids = [];
  for (const value of values) {
    const key = { attributeId: attr.id, value };
    ids.push((await prisma.attributeValue.upsert({ where: { attributeId_value: key }, update: {}, create: key })).id);
  }
  return ids;
};
const WEIGHTS = [["500 g", 1], ["1 kg", 1.8], ["2 kg", 3.4]];
for (const slug of ["demo-chocolate-truffle-cake", "demo-lilac-drip-cake"]) {
  const cake = await prisma.product.findUnique({ where: { slug }, include: { variants: { include: { attributes: true } } } });
  if (cake?.variants.length !== 1 || cake.variants[0].attributes.length) continue;
  const weights = await attribute("Weight", WEIGHTS.map(([w]) => w));
  const types = await attribute("Egg or eggless", ["Eggless", "With egg"]);
  const [first] = cake.variants;
  const priceOf = (price, factor, type) => (price == null ? null : Math.round((Number(price) * factor) / 10) * 10 - 1 - (type === 1 ? 50 : 0));
  for (const [w, [, factor]] of WEIGHTS.entries()) {
    for (const [t, typeId] of types.entries()) {
      const attributes = { create: [{ attributeValueId: weights[w] }, { attributeValueId: typeId }] };
      if (w === 0 && t === 0) await prisma.productVariant.update({ where: { id: first.id }, data: { attributes } });
      else {
        await prisma.productVariant.create({
          data: {
            productId: cake.id, sku: `${first.sku}-${w + 1}${t ? "E" : ""}`, quantity: 50, attributes,
            price: priceOf(first.price, factor, t), salePrice: priceOf(first.salePrice, factor, t),
          },
        });
      }
    }
  }
  await prisma.product.update({ where: { id: cake.id }, data: { hasVariants: true } });
}
console.log(`Badges: ${await prisma.badge.count()}, personalised products: ${(await prisma.product.findMany({ select: { personalisation: true } })).filter((p) => p.personalisation).length}`);
await prisma.$disconnect();
process.exit(0);
