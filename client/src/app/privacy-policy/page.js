import PolicyPage, { A, BusinessDetails, List } from "@/components/policy/PolicyPage";

export const metadata = {
  title: "Privacy Policy | Florbloom",
  description: "What personal data Florbloom collects, why, who it is shared with, and how to see, correct or delete it.",
  alternates: { canonical: "/privacy-policy" },
};

const SECTIONS = [
  { title: "What we collect", body: <List items={[
    <span key="1"><strong>Your details:</strong> name, email, phone number, and an account password, which we store only in scrambled form.</span>,
    <span key="2"><strong>Order details:</strong> what you bought, delivery address, date and time slot, order notes and how you paid.</span>,
    <span key="3"><strong>Gift details:</strong> the receiver&apos;s name, phone number and address, and your card message.</span>,
    <span key="4"><strong>Personalisation:</strong> the text, photos and song or video links you add to a product.</span>,
    <span key="5"><strong>What you save or send us:</strong> addresses, wishlist, birthday and anniversary reminders, reviews and their photos, and messages and enquiries.</span>,
    <span key="6"><strong>How you use the site:</strong> the pages and products you view.</span>,
  ]} /> },
  { title: "Why we use it", body: <>
    <List items={["to prepare and deliver your order, and to contact you or the receiver about it", "to run your account and send you sign-in codes and order updates", "to send the birthday and anniversary reminders you ask for", "to ask for a review after a delivery", "to answer your questions and enquiries", "to send offers if you signed up for them", "to keep the accounts and tax records the law asks for", "to prevent misuse and improve the site"]} />
  </> },
  { title: "When you send a gift", body: <>
    <p>We use the receiver&apos;s details only to deliver the gift and to help if there is a problem. We do not send them offers. Please give us someone&apos;s details only if you believe they would be happy with that.</p>
    <p>If you ask us to hide your name, we do not tell the receiver who sent the gift, unless the law requires it.</p>
  </> },
  { title: "Photos you upload", body: <p>We use your photos only to make your order. They are stored at a long, random web address that is not listed anywhere, but anyone who has that address could open it. We do not delete them automatically, so <A href="/contact">ask us</A> if you want yours removed after delivery. Please upload only photos you have the right to use.</p> },
  { title: "Payments", body: <p>Online payments are handled by a payment company. Your card number, CVV and UPI PIN go to them, not to us. We only receive confirmation of the payment and its reference number.</p> },
  { title: "Who we share it with", body: <>
    <p>We do not sell your personal data. We share only what is needed with:</p>
    <List items={["the people who prepare and deliver your order", "companies that run services for us, such as hosting, file storage, email, SMS and payments", "analytics and advertising services, if we use them, to understand visits to the site", "authorities, when the law requires it"]} />
    <p>Some of these companies may store data outside India.</p>
  </> },
  { title: "Cookies and similar storage", body: <p>We use cookies to keep you signed in. Your browser also remembers your bag, wishlist and pincode, so they are still there when you come back. Analytics and advertising services may set their own cookies. You can delete or block cookies in your browser, but signing in will not work without them.</p> },
  { title: "How long we keep it", body: <p>We keep your account data while you have an account. We keep order and invoice records for as long as tax and accounting law requires. We delete other data when we no longer need it, or when you ask us to and the law allows it.</p> },
  { title: "Your choices and rights", body: <>
    <p>You can change your details, addresses and reminders in <A href="/account">your account</A>. You can also <A href="/contact">ask us</A> to:</p>
    <List items={["tell you what data we have about you and who we shared it with", "correct or complete it", "delete it, or close your account", "stop using it for something you agreed to earlier", "note a person who can use these rights for you if you die or cannot do so yourself"]} />
    <p>Offer emails have an unsubscribe link. If you are not happy with our answer to a complaint, you can go to the Data Protection Board of India.</p>
  </> },
  { title: "Keeping it safe", body: <p>Connections to the site are encrypted, and only staff who need your data can see it. No system is perfectly safe. If a leak affects you, we will tell you and the authorities as the law requires.</p> },
  { title: "Children", body: <p>The site is for people aged 18 and over. If you think a child has given us their data, please tell us and we will delete it.</p> },
  { title: "Changes to this policy", body: <p>When we change this policy, we update it here with a new date. We tell account holders by email about important changes.</p> },
  { title: "Contact and complaints", body: <BusinessDetails /> },
];

export default function PrivacyPolicyPage() {
  return <PolicyPage href="/privacy-policy" title="Privacy Policy" intro="What we know about you and the people you send gifts to, why we need it, and how to have it corrected or deleted." sections={SECTIONS} />;
}
