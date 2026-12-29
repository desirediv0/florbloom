/**
 * First questions for the FAQ page.
 *   npm run seed:faqs
 * Does nothing once there are questions in the admin, so it never changes or repeats them.
 */
import { prisma } from "../config/db.js";

const FAQS = {
  Delivery: [
    ["Where do you deliver?", "To selected pincodes in Delhi and Gurugram. Enter the pincode on the product page to check. If we do not cover it yet, leave your email there and we will tell you when we do."],
    ["Can I get my order today?", "Yes, if you order before the daily cut-off and a slot is free. The time left is shown while you choose your delivery slot."],
    ["Can I choose an exact time?", "Fixed-time delivery lets you pick the hour. Midnight delivery arrives between 11 PM and 12 AM."],
    ["How much is delivery?", "It depends on the delivery type and the pincode. You see the charge when you choose a slot, before you order."],
    ["How do I follow my order?", 'We email you at every step, and you can see the status under <a href="/account/orders">My Orders</a>. We deliver ourselves, so there is no courier tracking number.'],
    ["What if nobody is home?", 'We call the number on the order, and then the person who placed it. <a href="/shipping-policy">Our delivery policy</a> explains what happens next.'],
  ],
  "Ordering and payment": [
    ["Do I need an account?", "No, you can check out as a guest. If your email has been used here before, we send you a code to confirm that it is you."],
    ["How can I pay?", "The ways to pay are shown at checkout. Cash on Delivery is available when you order for yourself."],
    ["How do I use a voucher?", "Enter the code in your bag. If we gave you a voucher by email address, sign in and look under Gift Vouchers in your account."],
  ],
  Gifts: [
    ["Can I send a gift to someone else?", "Yes. Choose Send as a gift at checkout and enter your details and the receiver's. Gifts are paid online, so the receiver is never asked for money. If the option says Coming soon, online payment is not open yet."],
    ["Can I hide my name?", "Yes. When you send a gift, you can choose not to show the receiver who it is from."],
    ["Is the greeting card free?", "Yes, one card with each order. Write up to 250 characters and we will add it."],
  ],
  Personalisation: [
    ["Which products can I personalise?", "Those that show the options on their page, such as a name, photo, font, colour or message on a cake."],
    ["Can I change the text or photo after ordering?", "Contact us straight away with your order number. We can change it until we have started making your gift."],
  ],
  "Changes and refunds": [
    ["Can I cancel my order?", 'Cash on Delivery orders can be cancelled under <a href="/account/orders">My Orders</a> until they are out for delivery. For orders paid online, contact us as early as you can.'],
    ["What if something arrives damaged or wrong?", 'Send us your order number and photos within 24 hours of delivery. We will replace it or refund the part that went wrong. More in our <a href="/return-policy">refund policy</a>.'],
  ],
  "Offices and events": [
    ["Do you take bulk or office orders?", 'Yes. Send us the details on the <a href="/corporate-gifting">corporate gifting page</a>.'],
    ["Do you decorate birthdays and weddings?", 'Yes. Tell us about your event on the <a href="/birthday-wedding-decor">decor page</a>.'],
  ],
};

const count = await prisma.fAQ.count();
if (count) {
  console.log(`There are already ${count} questions, so nothing was added.`);
} else {
  const data = Object.entries(FAQS).flatMap(([category, items]) => items.map(([question, answer]) => ({ category, question, answer })));
  await prisma.fAQ.createMany({ data: data.map((faq, i) => ({ ...faq, order: i + 1 })) });
  console.log(`Added ${data.length} questions`);
}
process.exit(0);
