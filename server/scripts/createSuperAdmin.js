// Creates (or resets) a SUPER_ADMIN.
// Usage: node scripts/createSuperAdmin.js <email> <password> [firstName] [lastName]
import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "../config/db.js";

const [email, password, firstName = "Super", lastName = "Admin"] = process.argv.slice(2);
if (!email || !password) {
  console.error("Usage: node scripts/createSuperAdmin.js <email> <password> [firstName] [lastName]");
  process.exit(1);
}

const hashed = await bcrypt.hash(password, 10);
const admin = await prisma.admin.upsert({
  where: { email: email.toLowerCase() },
  update: { password: hashed, role: "SUPER_ADMIN", isActive: true },
  create: { email: email.toLowerCase(), password: hashed, firstName, lastName, role: "SUPER_ADMIN", isActive: true },
});
console.log(`Super admin ready: ${admin.email} (id ${admin.id})`);
await prisma.$disconnect();
