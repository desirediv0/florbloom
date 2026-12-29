/**
 * Example sizes, prices and discounts for the flower subscription page. The prices are dummies.
 *   npm run seed:subscriptions
 * Does nothing once there is a size in the admin.
 */
import { prisma } from "../config/db.js";

const PLANS = [
  { name: "Petite", price: 499, description: "A small bunch of seasonal flowers for a desk or bedside." },
  { name: "Classic", price: 799, description: "A full bouquet for a dining table or reception." },
  { name: "Grand", price: 1299, description: "A large arrangement with premium flowers for a lobby or living room." },
];

if (await prisma.subscriptionPlan.count()) {
  console.log("There are already sizes, so nothing was added.");
} else {
  await prisma.subscriptionPlan.createMany({ data: PLANS.map((plan, position) => ({ ...plan, position })) });
  await prisma.subscriptionSetting.upsert({ where: { id: "default" }, update: {}, create: { id: "default", discounts: { 1: 0, 3: 5, 6: 10, 12: 15 } } });
  console.log(`Added ${PLANS.length} sizes`);
}
process.exit(0);
