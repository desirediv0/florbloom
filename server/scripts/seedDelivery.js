/**
 * Fills in demo pincodes, the four delivery types and their time slots.
 * Existing rows are left as they are, so it is safe to run again.
 *   npm run seed:delivery
 */
import { prisma } from "../config/db.js";

// DEMO list until the client sends the real one
const PINCODES = [
  ["110001", "Connaught Place", "Delhi"],
  ["110016", "Hauz Khas", "Delhi"],
  ["110017", "Malviya Nagar", "Delhi"],
  ["110071", "Chhawla", "Delhi"],
  ["110075", "Dwarka", "Delhi"],
  ["110078", "Dwarka", "Delhi"],
  ["122001", "Gurugram", "Gurugram"],
  ["122002", "DLF", "Gurugram"],
  ["122018", "Sohna Road", "Gurugram"],
  ["122505", "Garhi Harsaru", "Gurugram"],
];

// DEMO charges and times
const METHODS = [
  { code: "SAME_DAY", name: "Same-Day Delivery", description: "Order today, delivered today", charge: 49, cutoffTime: "18:00", leadMinutes: 120, minDays: 0, maxDays: 0,
    slots: [["10:00", "13:00"], ["13:00", "16:00"], ["16:00", "19:00"], ["19:00", "22:00"]] },
  { code: "FIXED_TIME", name: "Fixed-Time Delivery", description: "Arrives within the hour you choose", charge: 149, leadMinutes: 240, minDays: 0, maxDays: 30,
    slots: Array.from({ length: 12 }, (_, i) => [`${String(9 + i).padStart(2, "0")}:00`, `${String(10 + i).padStart(2, "0")}:00`]) },
  { code: "MIDNIGHT", name: "Midnight Delivery", description: "Delivered late at night on the date you choose", charge: 199, cutoffTime: "19:00", leadMinutes: 0, minDays: 0, maxDays: 30,
    slots: [["23:00", "24:00"]] },
  { code: "STANDARD", name: "Standard Courier", description: "Delivered within a longer window", charge: 0, leadMinutes: 720, minDays: 1, maxDays: 30,
    slots: [["09:00", "13:00"], ["13:00", "17:00"], ["17:00", "21:00"]] },
];

await prisma.deliveryPincode.createMany({
  data: PINCODES.map(([code, area, city]) => ({ code, area, city })),
  skipDuplicates: true,
});
for (const [position, { slots, ...method }] of METHODS.entries()) {
  if (await prisma.deliveryMethod.findUnique({ where: { code: method.code } })) continue;
  await prisma.deliveryMethod.create({
    data: { ...method, position, slots: { create: slots.map(([startTime, endTime]) => ({ startTime, endTime })) } },
  });
}
console.log(`Pincodes: ${await prisma.deliveryPincode.count()}, types: ${await prisma.deliveryMethod.count()}, slots: ${await prisma.deliverySlot.count()}`);
await prisma.$disconnect();
process.exit(0);
