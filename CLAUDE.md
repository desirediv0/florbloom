# Florbloom

Ecommerce website for our client Florbloom. It was copied on 2026-12-29 from our master template, `/Volumes/akashssd/desirediv/ecom-dashboard-setup` (commit 36ea8ac). Almost every feature is already built. The work here is to customize the design and content, and add a few features if the client needs them. Look for an existing feature before building a new one.

Do not change the template folder from this project. If a bug also exists in the template, tell the user so it can be fixed there too.

## Apps

| Folder | What it is | Local URL | Start |
|---|---|---|---|
| `client` | Store (Next.js) | http://localhost:3000 | `npm run dev` |
| `front` | Admin dashboard (Vite, React) | http://localhost:4173 | `npm run dev` |
| `partner` | Partner portal (Vite, React) | http://localhost:5001 | `npm run dev` |
| `server` | API (Express, Prisma, PostgreSQL) | http://localhost:4000 | `npm run dev` |

## Done

- Brand name set to Florbloom in all four apps and the emails.
- Dependencies installed. `client`, `front` and `partner` build.
- `.env` files created with new secrets (`client/.env.local`, and `.env` in the others). They are ignored by git.
- Tested on a temporary database: 10 store pages loaded and admin login worked. Payments, emails and image uploads are not tested.
- `server/.env` filled with database, Spaces and SMTP values. Local database is `florbloom` on PostgreSQL 16 (Homebrew), with `demo-` products, `demo-addon-` add-ons and dummy delivery data. Demo products and pincodes must be replaced before launch.
- Logo placed in the store header and footer (`client/public/logo.png`). Brand colours are `bloom` in `client/tailwind.config.js`.
- Pincode check and delivery slots (client point 1). One slot per order, chosen on the product page or at checkout. Delivery charge = delivery type charge + pincode extra charge. Rules are in `server/utils/delivery.js`; admin page is Orders > Delivery & Pincodes; dummy data comes from `npm run seed:delivery` in `server`. Tested with Cash on Delivery only.

- Purple theme and FNP-style home page. The template's `black`, `noir` and `gold` colour names now hold Florbloom's ink and purple (`client/tailwind.config.js`, `client/src/app/globals.css`). Display font is Rosarivo.
- Home page sections are in `client/src/components/home`. Occasion cards and the "Gifts for" people come from the sub-categories of the `occasions` and `gifts-for` categories; Favourites shows products marked featured; hero slides come from admin banners, with default slides until one is added. Mapping is in `client/src/lib/storefront.js`.
- Paper-flower illustrations in `client/public/art`, drawn by `client/scripts/makeArt.mjs`. They stand in until photos are uploaded in the admin.
- Categories and 14 demo products: `npm run seed:store` in `server`. `npm run seed:store -- --remove-demo` hides the demo products.
- Gift checkout (client point 12). The buyer picks "For myself" or "Send as a gift" (`Order.orderFor`). Rules are in `server/utils/orderGift.js`, form parts in `client/src/components/checkout/GiftOptions.jsx`. On a gift, the shipping address is the receiver, and the invoice, emails and SMS go to the sender. Gifts are paid online only (user decision): Cash on Delivery is hidden and refused for them, and the gift choice shows "Coming soon" until an online payment method is on. Receivers are saved as addresses with `isRecipient`, never as the default. Tested with Razorpay test keys.
- Order status by hand (client point 9): placed (`PENDING` cash, `PAID` online), `CONFIRMED`, `PROCESSING` = Preparing, `SHIPPED` = Out for Delivery, `DELIVERED`. Rules and the email for each step are in `server/utils/orderStatus.js`; times are saved in `OrderStatusEvent`. Emails can be switched off per step in the admin (Login, OTP & Notifications > Order messages). The delivered email carries the review links. My Orders refreshes itself every 20 seconds. Emails use the Florbloom colours.
- "Frequently Bought Together" was removed from product pages (user decision). Add-ons replaced it.
- Add-ons (client point 4). An add-on is a normal product with visibility `ADDON`: left out of listings, search and review requests. `ProductAddOn` links it to products; admin page is Products > Add-ons; rules are in `server/controllers/addon.controller.js`. The store shows them on the product page, in the popup after Add to Bag / Buy Now (`client/src/components/addons`), and in the bag. Nothing is preselected.
- Free greeting card (client point 4): one per order, message up to 250 characters, saved in `Order.giftMessage` for all orders, not only gifts. No message means no card. The choice is kept in the cart context (`card`), so popup, bag and checkout share it.
- Badges (client point 5). Text, background and text colour are set in Products > Badges, which also ticks them on products (up to 3 each). The store reads all of them in one request, `GET /public/product-marks` (`client/src/lib/product-marks.js`).
- Personalisation (client point 7): text with a character limit, font, text/foil colour, live preview on the photo, choices (theme, flavour), photo upload with crop and zoom, and a song/video link. Set per product in Products > Personalisation, saved in `Product.personalisation`. Rules are in `server/utils/personalisation.js`; the store's form is in `client/src/components/personalise`. The customer's choices are saved on the bag line and in `OrderItem.productSnapshot.personalisation`; each different personalisation is its own bag line. Customer photos are public files under `<UPLOAD_FOLDER>/personalised/` with random names, and are never deleted automatically. Uploads were tested with a fake bucket only.
- Cake weight and egg/eggless change the price, so they are product variants, not personalisation. Examples on the demo products: `npm run seed:personalise` in `server` (only fills in what is missing).
- 30 more realistic demo products: `npm run seed:catalogue` in `server` (`scripts/seedCatalogue.js`). Prices are close to fnp.com's; names, texts and photos must not be copied from there. The first 14 demo products are hidden. Photos are in `client/public/demo` (all CC0, sources in `client/scripts/demo-photo-sources.md`); the same script puts them on products, add-ons, categories, occasions and three home banners, and never replaces a picture set in the admin. Only add photos with a free commercial licence or the client's own. Before launch remove the demo banners, category pictures and the `demo` folder.
- Smart search (client point 2). `client/src/components/layout/SearchBox.jsx` opens on click with popular searches, categories, people and occasions, and shows products while typing (`GET /public/search-suggestions`). Popular searches are set in Products > Popular searches (`PopularSearch`). Matching rules are in `server/utils/productSearch.js`, shared with the results page: every word must be found, but in any of name, description, category, sub-category, brand or tags.
- Luxe page (client point 3). `/category/luxe` renders `client/src/components/luxe/LuxePage.jsx` instead of the normal category page; `/luxe` redirects there. Its text and photo come from the Luxe category in the admin, with defaults until they are filled in. The first three products are shown large.
- Video stories on the home page (client point 6). `client/src/components/home/VideoStories.jsx` is the row and `StoryPlayer.jsx` the player with the tagged products. Admin page is Marketing > Video Reels (upload MP4/WebM/MOV, or an Instagram, YouTube, Facebook or Vimeo link; up to 5 products each); the section is hidden until there is an active video. Products with options or personalisation show only View. The admin page needs `VITE_FEATURE_VIDEO_REELS=true` in `front/.env`, also for the live build. Uploads were tested with a fake bucket only.
- `server/utils/productCards.js` makes the small product cards for search and videos, and says if a product can be added to the bag directly.
- The Men / Women / Unisex filter was removed from the shop page (user decision). The field is still in the admin product form.
- Coupons for chosen customers (client point 10). The template's coupons stay as they were; `Coupon.emails` (admin: Coupons > Who can use it) limits a code to those emails, one use each, and a cancelled order gives the use back. Rules are in `server/utils/couponCustomer.js`, checked in the bag for signed-in customers and always when the order is placed. Customers see theirs in Account > Gift Vouchers (`client/src/app/account/vouchers`). Nothing emails the code to the customer.
- Coupons and reviews are not linked, and no coupon is given for a review (user decision).
- Review email (client point 10): Reviews > Review email sets when it goes out (with the Delivered email, some days later, or only by hand from the order) and its text. Rules are in `server/utils/reviewEmail.js` and `reviewRequest.js`; planned ones are kept in `Order.reviewRequestDueAt` and sent by a timer in `server/index.js`.
- Corporate gifting form (client point 13, first of two). The template's form only showed a thank-you and dropped the enquiry. It now goes through `POST /content/contact` with `form: "corporate"`; fields and rules are in `server/utils/enquiry.js`, shared by both enquiry forms. Enquiries and contact messages are saved in `ContactSubmission`, told apart by `form`, and shown in Orders > Corporate Enquiries or Support > Contact (one admin page, `ContactManagementPage.tsx`), and emailed to `ADMIN_EMAIL` (or `SMTP_USER` when that is empty).
- Birthday & wedding decor page (client point 13, second form): `/birthday-wedding-decor`, form in `client/src/components/decor/DecorForm.jsx`, sent as `form: "decor"` and shown in Orders > Decor Enquiries. The event types are listed in both `DecorForm.jsx` and `server/utils/enquiry.js`. Its text and illustrations are ours; the client has not confirmed them.
- My Reminders (client point 11): customers save birthdays and anniversaries (day and month, no year) in `client/src/app/account/reminders` and get one email a year, 1, 3, 7 or 14 days before. Rules are in `server/utils/reminders.js`; dates are in Indian time and emails go out between 9:00 and 21:00 from a timer in `server/index.js`. It can be switched off in the admin with the order messages (`OCCASION_REMINDER`).
- Policy pages (client point 11): `/shipping-policy` (Delivery), `/return-policy` (Refund & Cancellation), `/privacy-policy`, `/terms`, all built with `client/src/components/policy/PolicyPage.jsx`. They are drafts the client has not approved; when a rule on the site changes (cancelling, slots, payment), change the text too. Legal details come from `client/src/lib/business.js` and show "To be added" while empty.
- FAQ page `/faqs` shows the questions from the admin (FAQ page), grouped by category; the contact page shows the first five. `npm run seed:faqs` in `server` adds the first 18, only when there are none. The template's warranty page was removed.
- Flower subscriptions (client point 8): `/flower-subscription`, form in `client/src/components/subscription/SubscriptionBuilder.jsx`; customers see theirs in Account > Subscriptions. Paid in full at the start through Razorpay (user decision); the page shows "Coming soon" until Razorpay is on. It needs an account, no guests. Rules, prices and emails are in `server/utils/subscription.js`; the price includes delivery, so the pincode's extra charge is not added, and these deliveries do not count towards slot limits. A payment whose page was closed too early is found by the same check as for orders (`paymentRecovery.js`). Admin page is Orders > Flower Subscriptions (schedule, subscribers, sizes and prices); refunds are made by hand in Razorpay. Sizes and discounts from `npm run seed:subscriptions` are dummy values. Tested with a fake Razorpay only.
- Leftover template text (jewellery, grocery, medicine, audio) removed from the store, admin and server, with the unused home sections in `client/src/components/sections` and the `/industries` and `/why-us` pages (both redirect). The partner page `/become-partner` still exists but nothing links to it.
- The customer's Returns page was removed (user decision): it could not request a return, and the policy tells customers to contact the shop. `/account/returns` redirects to `/return-policy`. The admin's Return Requests page and the API are still there.
- Full check of store and admin on 2026-12-30, on a copy of the database with a fake Razorpay, mailbox and storage. Not covered: Razorpay's real pop-up, real storage uploads, SMS, couriers, QuickBooks, the partner portal and the modules marked as paid features.
- Never use a component defined inside another component when it holds a text box or slider (`<Form />` inside `Page`): it is rebuilt on every letter and loses the cursor. Call it as a function. The same happens when a list page swaps itself for a loading screen while searching. Test forms by typing letter by letter, not by filling them in.
- Stock for customers' orders is lowered only through `takeStock` (`server/utils/cartSnapshot.js`), which never goes below zero. A cash order empties the bag first, so a double click makes one order.
- Sign-in and code checks allow 20 wrong attempts per 15 minutes for each address (`loginRateLimiter`).
- `client/src/app/error.js` and `not-found.js` are the store's error and "page not found" pages. The unused `/profile` page was removed and redirects to `/account`.
- The gift finder links stay hidden until its quiz is set up in the admin.
- Razorpay tested on 2026-12-30 with test keys (netbanking demo bank): normal order, closed window, cancelled payment, coupon with add-ons, gift. Order emails arrived through Brevo. The test keys belong to an account shared with other projects: use the client's own live keys at launch.
- Paid, but the page closed before it could tell us: `server/utils/paymentRecovery.js` creates the order or subscription, with the same code as the checkout page (`paymentVerification`). Two ways lead there: Razorpay's webhook `POST /api/webhooks/razorpay`, and a timer every 10 minutes that asks Razorpay about unfinished checkouts 5 min, 15 min, 1 h and 24 h after they started, then stops (`paymentChecks.js`, `nextCheckAt` on `PaytmTransaction` and `Subscription`). It never refunds. What can't become an order (sold out, possible double payment) is emailed to the shop once and marked `NEEDS_REVIEW`. "Check Now" on the Orders page stays as the last resort; orders recovered there by hand lose the delivery slot, card, gift details and personalisation. The webhook was tested with a fake Razorpay only.
- `client/src/middleware.js` never redirects away from `/auth`: an expired sign-in cookie used to lock customers out of the sign-in page. The template has the same bug.

## Still to do

- Emails go through the client's Brevo account (SMTP values in `server/.env`, login accepted on 2026-12-30). The sender is the client's Gmail address for now: verify their domain in Brevo and change `FROM_EMAIL` before launch. `ADMIN_EMAIL` is our test inbox: change it to the client's before launch.
- Fill in the empty store details in `server/.env`. The user types keys into the file; do not ask for them in chat.
- Razorpay keys are entered in the admin (Payment Gateway Settings); checkout reads them from the database, not from `.env`. "Send as a gift" opens once Razorpay is on. Replace the test keys with the client's live keys before launch.
- When the site is online, set up the webhook: the address and steps are in the admin under Payment Gateway Settings (event `payment.captured`, and the same secret in both places).
- Before launch, remove the payment test data: customer "Test Customer", coupon `TESTPAY10`, their orders and subscription.
- Replace the illustrations with real product, banner and category photos.
- Replace the phone number `+91 76783 36268` / `917678336268` everywhere. It came with the template and is not confirmed as Florbloom's.
- Replace `yourdomain.com` addresses, `yourbrand` social links and the placeholder store address.
- Image URLs are hardcoded to `desirediv-storage.blr1.digitaloceanspaces.com` in many files. Change them if Florbloom uses a different bucket.
- Fill in the address, GSTIN, email and phone for invoices in the admin (Invoice Settings). Until then invoices show only "Florbloom".
- The About page (`/about`) says only what the site does. Add the brand story, founder and team once the client sends them.
- Fill in `client/src/lib/business.js` (legal name, address, email, phone, grievance officer) and have the client approve the policy and FAQ drafts.

## Setting up a new, empty database

`prisma migrate deploy` fails on an empty database because about 20 tables are not created by any migration. In `server`, after setting `DATABASE_URL`:

1. `npx prisma db push`
2. `npx prisma migrate resolve --applied <name>` for each folder in `prisma/migrations`
3. `node scripts/createSuperAdmin.js <email> <password>`

Use these steps only on a new, empty database. For later schema changes, use migrations as normal.

## Keep as is

The line "GIFTS THAT REPRESENT YOUR BRAND" on the corporate gifting page is correct. It means the buyer's company, not Florbloom.

## Brand details

Provided by the client on 2026-12-29:

- Sells flowers, cakes, plants, personalised gifts, a premium Luxe range and flower subscriptions.
- Delivers in Delhi and Gurugram only.
- Logo: `logo.pdf` in the project root (purple lotus and wordmark, `#9770cf`). Placed in the store, not in the admin or partner apps.
- The home page should feel like fnp.com, but premium, not generic.
- References: fnp.com (search, video stories, personalisation, delivery slots), floweraura.com (badges, add-on popup), igp.com (photo upload, text preview), interflora.in (Luxe and subscription pages).
- Orders are managed by hand in the admin. No courier or tracking API.
- Payment at launch is Cash on Delivery, with online payment kept ready.

Still needed: phone, email, address, domain, social links.
