import PolicyPage, { A, BusinessDetails, List } from "@/components/policy/PolicyPage";

export const metadata = {
  title: "Refund & Cancellation Policy | Florbloom",
  description: "How to cancel a Florbloom order, what to do if something arrives damaged, wrong or late, and how refunds are paid.",
  alternates: { canonical: "/return-policy" },
};

const SECTIONS = [
  { title: "Cancelling an order", body: <>
    <List items={[
      <span key="1"><strong>Cash on Delivery orders:</strong> you can cancel under <A href="/account/orders">My Orders</A> until the order is out for delivery.</span>,
      <span key="2"><strong>Orders paid online:</strong> please <A href="/contact">contact us</A> with your order number. If we have not started preparing the order, you get a full refund.</span>,
    ]} />
    <p>Once we have started a paid order, the flowers are cut, the cake is baked or your name is printed, so we may not be able to cancel it or refund it in full. Please cancel as early as you can.</p>
    <p>If we have to cancel your order, for example because an item is not available, you get a full refund of anything you paid.</p>
  </> },
  { title: "Flower subscriptions", body: <>
    <p>To move a delivery, <A href="/contact">contact us</A> at least 2 days before it. You can also end a subscription early. We then refund the deliveries still to come, at the price you paid for each. A delivery less than 2 days away can no longer be refunded.</p>
  </> },
  { title: "If something is wrong", body: <>
    <p>Tell us within 24 hours of delivery if your order:</p>
    <List items={["arrived damaged, or the flowers or cake were not fresh", "is not what you ordered, or something is missing", "has a mistake in the personalisation that was not in what you sent us", "arrived after the time slot you chose, for reasons within our control"]} />
    <p><A href="/contact">Contact us</A> with your order number and clear photos of the item and its packaging. We will offer a replacement, or a refund for the part that went wrong. The choice depends on the problem and on what we can still deliver in time.</p>
  </> },
  { title: "What we cannot take back", body: <>
    <p>Flowers, cakes, chocolates and plants do not keep, and personalised gifts are made only for you. We cannot take these back because you changed your mind. This does not affect your rights when something is damaged, wrong or late.</p>
    <p>We also cannot refund an order when:</p>
    <List items={["the address or phone number we were given was wrong, or nobody could receive it", "the receiver refused the gift", "the problem comes from how it was kept after delivery, such as flowers without water", "the text, photo or link you sent had a mistake in it"]} />
  </> },
  { title: "Small differences", body: <p>Flowers are natural, so colour, size and shape vary a little from the photos. If a flower is out of season, we may use a similar one of the same or higher value and keep the overall look. We contact you first if the change is a big one.</p> },
  { title: "How refunds are paid", body: <>
    <List items={[
      <span key="3"><strong>Paid online:</strong> back to the same card, UPI or account you paid with.</span>,
      <span key="4"><strong>Paid in cash:</strong> to a UPI ID or bank account in the name of the person who ordered.</span>,
    ]} />
    <p>We send the refund within 5 to 7 working days of agreeing it with you. Your bank may need a few more days to show it.</p>
    <p>If you used a voucher and the whole order is cancelled, you can use the voucher again while it is still valid.</p>
  </> },
  { title: "Contact and complaints", body: <BusinessDetails /> },
];

export default function RefundPolicyPage() {
  return <PolicyPage href="/return-policy" title="Refund & Cancellation Policy" intro="Fresh flowers and cakes cannot be sent back like other shopping, so here is what we do when plans change or something goes wrong." sections={SECTIONS} />;
}
