import PolicyPage, { A, BusinessDetails, List } from "@/components/policy/PolicyPage";

export const metadata = {
  title: "Terms & Conditions | Florbloom",
  description: "The terms for ordering flowers, cakes, plants and personalised gifts from Florbloom.",
  alternates: { canonical: "/terms" },
};

const SECTIONS = [
  { title: "Using the site", body: <p>You must be 18 or older to order. Please give correct details, keep your password and sign-in codes to yourself, and tell us if someone else has used your account.</p> },
  { title: "Orders", body: <>
    <p>When you place an order, we send you an email to say we have received it. The order is accepted when we confirm it. We may refuse or cancel an order, for example if an item is not available, the address is outside our area, the price was clearly wrong, or we suspect misuse. You then get back anything you paid.</p>
  </> },
  { title: "Prices and payment", body: <>
    <p>Prices are in Indian rupees. The delivery charge and any discount are shown before you place the order. A price change does not affect orders you have already placed.</p>
    <p>The ways to pay are shown at checkout. For Cash on Delivery, please keep the amount ready. Gifts sent to someone else must be paid online, so the receiver is never asked for money.</p>
  </> },
  { title: "Products and photos", body: <p>Flowers, cakes and handmade items differ a little from their photos. We may replace a flower that is out of season with a similar one of the same or higher value, and we contact you first if the change is a big one. Vases, stands and props in photos are included only if the description says so.</p> },
  { title: "Allergies and care", body: <p>Cakes and chocolates may contain or have touched milk, nuts, wheat, soy or egg, including eggless cakes. Some flowers and plants are harmful if eaten, so keep them away from children and pets. Please ask us before ordering if someone has an allergy.</p> },
  { title: "Personalised gifts and card messages", body: <>
    <p>We print text as you type it, so please check the spelling. By sending us text, photos or links, you confirm that you may use them and you allow us to use them to make your order.</p>
    <p>We may refuse anything that is illegal, hateful, threatening or sexual, or that uses someone&apos;s photo without permission. You may send a gift without showing your name, but not to trouble or frighten someone.</p>
  </> },
  { title: "Delivery, cancellation and refunds", body: <p>These are covered in our <A href="/shipping-policy">Delivery Policy</A> and <A href="/return-policy">Refund &amp; Cancellation Policy</A>, which are part of these terms.</p> },
  { title: "Vouchers and offers", body: <List items={["Each code has its own rules, such as a minimum order or an end date.", "A voucher given to your email address is for you only and works once.", "Vouchers cannot be exchanged for cash.", "We may withdraw a code that is misused."]} /> },
  { title: "Reviews", body: <p>Reviews must be your own honest opinion of something you received. We may decide not to show reviews that are abusive, false or not about the product. By posting a review, you allow us to show it with your name and photos on our site.</p> },
  { title: "Flower subscriptions", body: <p>You pay for all deliveries at the start, and delivery is included in the price. A subscription ends with its last delivery and does not renew by itself. Our florists choose the flowers for each delivery. Moving a delivery and stopping early are covered in our <A href="/return-policy#flower-subscriptions">Refund &amp; Cancellation Policy</A>.</p> },
  { title: "Corporate orders and event decor", body: <p>Sending an enquiry does not book anything. The price, date and payment terms are the ones we agree with you in writing.</p> },
  { title: "Our content", body: <p>The Florbloom name, logo, designs, photos and text belong to us or to people who allow us to use them. Please do not copy them for business use without asking.</p> },
  { title: "Our responsibility", body: <p>If something goes wrong with an order, we put it right as described in our refund policy. As far as the law allows, we are not responsible for more than the amount you paid for that order, or for problems caused by things we cannot control, such as extreme weather, strikes or road closures. Nothing here takes away the rights you have as a consumer.</p> },
  { title: "Law and disputes", body: <p>Indian law applies to these terms. Please contact us first, so we can try to solve the problem. If that does not work, the courts in Delhi can decide, and you can always go to the consumer commission for your area.</p> },
  { title: "Changes to these terms", body: <p>We may update these terms. The version on this page on the day you order applies to that order.</p> },
  { title: "Contact and complaints", body: <BusinessDetails /> },
];

export default function TermsPage() {
  return <PolicyPage href="/terms" title="Terms & Conditions" intro="These terms apply when you use this site or order from Florbloom." sections={SECTIONS} />;
}
