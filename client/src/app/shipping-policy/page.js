import PolicyPage, { A, BusinessDetails, List } from "@/components/policy/PolicyPage";

export const metadata = {
  title: "Delivery Policy | Florbloom",
  description: "Where Florbloom delivers in Delhi and Gurugram, the delivery times you can choose, and what happens if nobody is home.",
  alternates: { canonical: "/shipping-policy" },
};

const SECTIONS = [
  { title: "Where we deliver", body: <>
    <p>We deliver to selected pincodes in Delhi and Gurugram. Enter the pincode on the product page or at the top of any page to see if we cover the area. If we do not, you can leave your email there and we will tell you when we start.</p>
  </> },
  { title: "Delivery times you can choose", body: <>
    <p>You choose the date and the time slot before you order:</p>
    <List items={[
      <span key="1"><strong>Same-day delivery:</strong> for orders placed before the daily cut-off. The time left is shown while you choose a slot.</span>,
      <span key="2"><strong>Fixed-time delivery:</strong> arrives within the hour you choose.</span>,
      <span key="3"><strong>Midnight delivery:</strong> arrives between 11 PM and 12 AM on the date you choose.</span>,
      <span key="4"><strong>Standard delivery:</strong> from the next day, within a longer time window.</span>,
    ]} />
    <p>Everything in one order arrives in the same slot. For different times or addresses, please place separate orders. On busy days such as Valentine&apos;s Day, slots can fill up early.</p>
  </> },
  { title: "Delivery charges", body: <p>The charge depends on the delivery type and the pincode. You see it when you choose a slot, and again in the total before you place the order.</p> },
  { title: "Following your order", body: <p>We email you when your order is confirmed, being prepared, out for delivery and delivered. You can also see its status under <A href="/account/orders">My Orders</A>. We deliver orders ourselves, so there is no courier tracking number.</p> },
  { title: "Address and phone number", body: <>
    <p>Please give a complete address and a phone number that will be answered at delivery time. For a gift, this is the receiver&apos;s phone number. If something is wrong, <A href="/contact">contact us</A> as soon as you can. We can usually correct it until the order is out for delivery, as long as the new address is in an area we cover.</p>
  </> },
  { title: "If nobody is there", body: <>
    <p>We call the phone number on the order. If nobody answers, we contact the person who placed the order. With your agreement we may leave the order with a neighbour, at reception or with security.</p>
    <p>If we cannot deliver, we try to agree on a new time with you. A second delivery may cost extra. Flowers and cakes do not keep for long, so if we cannot reach you or the receiver that day, we may not be able to deliver or refund the order.</p>
  </> },
  { title: "Delays", body: <p>Traffic, weather, road closures and very busy days can cause delays. If we expect to miss your slot, we will contact you. What you can ask for when an order arrives late is in our <A href="/return-policy">Refund &amp; Cancellation Policy</A>.</p> },
  { title: "Checking your order", body: <p>Please check the order when it arrives. If something is damaged, wrong or missing, take a photo and tell us within 24 hours.</p> },
  { title: "Contact and complaints", body: <BusinessDetails /> },
];

export default function DeliveryPolicyPage() {
  return <PolicyPage href="/shipping-policy" title="Delivery Policy" intro="Where we deliver, the times you can choose, and what happens if something gets in the way." sections={SECTIONS} />;
}
