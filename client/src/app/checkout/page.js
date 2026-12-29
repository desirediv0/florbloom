"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { fetchApi, formatCurrency, loadScript } from "@/lib/utils";
import { playSuccessSound, fireConfetti } from "@/lib/sound-utils";
import { Button } from "@/components/ui/button";
import {
    CreditCard,
    AlertCircle,
    Loader2,
    CheckCircle,
    MapPin,
    Plus,
    ShoppingBag,
    PartyPopper,
    Gift,
    Wallet,
    ArrowLeft,
    X,
    Tag,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import AddressForm from "@/components/AddressForm";
import { MessageAndNote, OrderForChoice, SenderDetails } from "@/components/checkout/GiftOptions";
import DeliveryPicker from "@/components/DeliveryPicker";
import { useDelivery } from "@/lib/delivery-context";
import Image from "next/image";
import { variantText } from "@/lib/cart-utils";
import PersonalisationRows from "@/components/personalise/PersonalisationRows";
import CheckoutRecommendations from "@/components/sections/CheckoutRecommendations";
import PurchaseTracking from "@/components/PurchaseTracking";

const getImageUrl = (image) => {
    if (!image) return "/placeholder.jpg";
    if (/^(https?:)?\//.test(image) || image.startsWith("/")) return image;
    return `https://desirediv-storage.blr1.digitaloceanspaces.com/${image}`;
};

export default function CheckoutPage() {
    const { isAuthenticated, user, loading: authLoading, refreshUser } = useAuth();
    const router = useRouter();
    const { cart, coupon, getCartTotals, clearCart, loading: cartLoading, mergeProgress, userCartLoaded, cardMessage } = useCart();
    const [addresses, setAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState("");
    const [loadingAddresses, setLoadingAddresses] = useState(true);
    // An address just added on this page: selected as soon as the list has it
    const newAddressRef = useRef("");
    // The address last chosen under each option, so switching back and forth keeps it
    const lastChosenRef = useRef({});
    // Gift orders go to a receiver and are paid by the buyer (the sender)
    const [orderFor, setOrderFor] = useState("SELF");
    const [gift, setGift] = useState({ senderName: null, senderPhone: null, hideSender: false, notes: "" });
    const updateGift = (changes) => setGift((prev) => ({ ...prev, ...changes }));
    // Shopify-style guest checkout: name/email/phone/address filled right on
    // this page. Submitting it creates or reuses an account and logs the
    // browser in, after which the rest of this page behaves exactly like an
    // already-authenticated checkout.
    const [guestForm, setGuestForm] = useState({
        name: "",
        email: "",
        phone: "",
        street: "",
        city: "",
        state: "",
        postalCode: "",
        country: "India",
        receiverName: "",
        receiverPhone: "",
    });
    const [guestSubmitting, setGuestSubmitting] = useState(false);
    const [guestError, setGuestError] = useState("");
    // Step 1 only asks for name/email/phone. If the server reports this is a
    // brand-new account (no saved addresses to reuse), we reveal the address
    // fields on the same form for step 2 instead of forcing an address up
    // front — an existing account signs straight in and picks/adds from its
    // real saved addresses further down the page instead.
    const [guestNeedsAddress, setGuestNeedsAddress] = useState(false);
    // Set once the server tells us these details belong to an existing
    // account — switches the form to "enter the code we sent you" instead
    // of silently signing into someone else's account.
    const [guestCodeSent, setGuestCodeSent] = useState(false);
    const [guestCode, setGuestCode] = useState("");
    const [paymentSettings, setPaymentSettings] = useState({
        cashEnabled: false,
        razorpayEnabled: true,
        paytmEnabled: false,
        phonepeEnabled: false,
        stripeEnabled: false,
        paypalEnabled: false,
        stripeCharge: null,
        paypalCharge: null,
        codCharge: 0,
    });
    const [pickedMethod, setPaymentMethod] = useState("RAZORPAY");
    // Gifts are paid online only: nobody can hand over cash at someone else's door.
    // The server refuses Cash on Delivery for gifts too (server/utils/orderGift.js).
    const onlineMethod = ["RAZORPAY", "PAYTM", "PHONEPE", "STRIPE", "PAYPAL"].find((m) => paymentSettings[`${m.toLowerCase()}Enabled`]);
    const giftAvailable = Boolean(onlineMethod);
    const isGift = orderFor === "GIFT" && giftAvailable;
    const paymentMethod = isGift && pickedMethod === "CASH" ? onlineMethod : pickedMethod;
    const [processing, setProcessing] = useState(false);
    // Blocks a second click before React re-renders, and stays blocked while the browser is leaving for Paytm/PhonePe
    const submittingRef = useRef(false);
    const leavingRef = useRef(false);
    const [orderCreated, setOrderCreated] = useState(false);
    const [orderId, setOrderId] = useState("");
    const [paymentId, setPaymentId] = useState("");
    const [razorpayKey, setRazorpayKey] = useState("");
    const [error, setError] = useState("");
    const [showAddressForm, setShowAddressForm] = useState(false);
    const [orderNumber, setOrderNumber] = useState("");
    const [purchaseAmount, setPurchaseAmount] = useState(null);
    const [successAnimation, setSuccessAnimation] = useState(false);
    const [redirectCountdown, setRedirectCountdown] = useState(6);
    const [confettiCannon, setConfettiCannon] = useState(false);

    // Delivery is charged by the chosen slot, for the pincode of the selected address
    const { chosen, pincode: deliveryPincode, refresh: refreshDelivery } = useDelivery();
    const selectedPincode = addresses.find((a) => a.id === selectedAddressId)?.postalCode?.trim() || "";
    const deliverySlot = selectedPincode && selectedPincode === deliveryPincode ? chosen : null;
    const delivery = deliverySlot ? { date: deliverySlot.date, slotId: deliverySlot.slotId } : null;

    // Own addresses and gift receivers are kept apart, so an order never goes to the wrong person
    const visibleAddresses = addresses.filter((a) => Boolean(a.isRecipient) === isGift);
    const addressFormOpen = showAddressForm || visibleAddresses.length === 0;
    const senderName = gift.senderName ?? (guestForm.name || user?.name || "");
    const senderPhone = gift.senderPhone ?? (guestForm.phone || user?.phone || "");
    const orderDetails = {
        orderFor: isGift ? "GIFT" : "SELF",
        notes: gift.notes,
        giftMessage: cardMessage,
        ...(isGift && { senderName, senderPhone, hideSender: gift.hideSender }),
    };

    const cartTotals = getCartTotals();
    const totals = {
        ...cartTotals,
        shipping: deliverySlot?.charge || 0,
        total: cartTotals.total - cartTotals.shipping + (deliverySlot?.charge || 0),
    };
    const codCharge = paymentMethod === "CASH" ? Number(paymentSettings.codCharge) || 0 : 0;

    useEffect(() => {
        if (deliveryPincode) setGuestForm((prev) => (prev.postalCode ? prev : { ...prev, postalCode: deliveryPincode }));
    }, [deliveryPincode]);

    // Prepaid (online payment) discount — only present when both COD and
    // Razorpay are enabled (server already gates this: it comes back as 0
    // otherwise). Purely a display/decision aid here; the server independently
    // recalculates and enforces the real charged amount at order-create time.
    const prepaidDiscountPercent = paymentSettings.prepaidDiscountPercent || 0;
    const prepaidDiscountAmount =
        prepaidDiscountPercent > 0
            ? Math.round(totals.subtotal * (prepaidDiscountPercent / 100) * 100) / 100
            : 0;
    const payableTotal =
        (paymentMethod === "RAZORPAY" || paymentMethod === "PAYTM" || paymentMethod === "PHONEPE" || paymentMethod === "STRIPE" || paymentMethod === "PAYPAL") && prepaidDiscountAmount > 0
            ? Math.max(totals.total - prepaidDiscountAmount, 1)
            : totals.total + codCharge;

    // Stripe / PayPal take payment in the currency the admin chose (USD): show every price in it
    const foreign = paymentMethod === "STRIPE" ? paymentSettings.stripeCharge : paymentMethod === "PAYPAL" ? paymentSettings.paypalCharge : null;
    const fmt = (amount) =>
        foreign && foreign.rate
            ? new Intl.NumberFormat("en-US", { style: "currency", currency: foreign.currency }).format(Math.round(Number(amount) * foreign.rate * 100) / 100)
            : formatCurrency(amount);

    // No more bouncing an unauthenticated visitor to /auth — a guest fills the
    // details form rendered further down instead (Shopify-style checkout).

    useEffect(() => {
        if (authLoading) return;
        // Right after guest checkout signs the browser in, the cart context
        // still has to fetch the server cart and merge the guest cart into
        // it (see cart-context.js) — cart.items is briefly [] during that
        // window. Wait for it to settle (cartLoading false, no merge in
        // progress) before treating the cart as genuinely empty, otherwise
        // this bounces a guest who just signed in straight back to /cart.
        if (cartLoading || mergeProgress || !userCartLoaded) return;
        if (isAuthenticated && cart.items?.length === 0 && !orderCreated) {
            router.push("/cart");
        }
    }, [authLoading, isAuthenticated, cart, router, orderCreated, cartLoading, mergeProgress, userCartLoaded]);

    useEffect(() => {
        const fetchPaymentSettings = async () => {
            try {
                const response = await fetchApi("/payment/settings", { credentials: "include" });
                if (response.success) {
                    const razorpayOn = response.data.razorpayEnabled ?? true;
                    const paytmOn = response.data.paytmEnabled ?? false;
                    const phonepeOn = response.data.phonepeEnabled ?? false;
                    const stripeOn = response.data.stripeEnabled ?? false;
                    const paypalOn = response.data.paypalEnabled ?? false;
                    const cashOn = response.data.cashEnabled ?? false;
                    setPaymentSettings({
                        cashEnabled: cashOn,
                        razorpayEnabled: razorpayOn,
                        paytmEnabled: paytmOn,
                        phonepeEnabled: phonepeOn,
                        stripeEnabled: stripeOn,
                        paypalEnabled: paypalOn,
                        stripeCharge: response.data.stripeCharge || null,
                        paypalCharge: response.data.paypalCharge || null,
                        codCharge: response.data.codCharge ?? 0,
                        prepaidDiscountPercent: response.data.prepaidDiscountPercent ?? 0,
                    });
                    // Default to whichever method is actually available.
                    if (razorpayOn) {
                        setPaymentMethod("RAZORPAY");
                    } else if (paytmOn) {
                        setPaymentMethod("PAYTM");
                    } else if (phonepeOn) {
                        setPaymentMethod("PHONEPE");
                    } else if (stripeOn) {
                        setPaymentMethod("STRIPE");
                    } else if (paypalOn) {
                        setPaymentMethod("PAYPAL");
                    } else if (cashOn) {
                        setPaymentMethod("CASH");
                    }
                }
            } catch (error) {
                console.error("Error fetching payment settings:", error);
                setPaymentMethod("RAZORPAY");
            }
        };
        fetchPaymentSettings();
    }, []);

    const fetchAddresses = useCallback(async () => {
        if (!isAuthenticated) return;
        setLoadingAddresses(true);
        try {
            const response = await fetchApi("/users/addresses", { credentials: "include" });
            if (response.success) {
                setAddresses(response.data.addresses || []);
            }
        } catch (error) {
            console.error("Error fetching addresses:", error);
            toast.error("Failed to load your addresses");
        } finally {
            setLoadingAddresses(false);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        fetchAddresses();
    }, [fetchAddresses]);

    // For myself: the default address is preselected. For a gift: the buyer picks the receiver.
    useEffect(() => {
        const options = addresses.filter((a) => Boolean(a.isRecipient) === isGift);
        const added = options.find((a) => a.id === newAddressRef.current);
        if (added) newAddressRef.current = "";
        setSelectedAddressId((current) => {
            if (added) return added.id;
            if (options.some((a) => a.id === current)) return current;
            return isGift ? "" : (options.find((a) => a.isDefault) || options[0])?.id || "";
        });
    }, [addresses, isGift]);

    useEffect(() => {
        const fetchRazorpayKey = async () => {
            try {
                const response = await fetchApi("/payment/razorpay-key", { credentials: "include" });
                if (response.success) {
                    setRazorpayKey(response.data.key);
                }
            } catch (error) {
                console.error("Error fetching Razorpay key:", error);
            }
        };
        if (isAuthenticated) fetchRazorpayKey();
    }, [isAuthenticated]);

    const handleAddressSelect = (id) => setSelectedAddressId(id);
    const handlePaymentMethodSelect = (method) => setPaymentMethod(method);
    const handleOrderForChange = (value) => {
        if (value === orderFor) return;
        lastChosenRef.current[orderFor] = selectedAddressId;
        newAddressRef.current = lastChosenRef.current[value] || "";
        setOrderFor(value);
        setShowAddressForm(false);
        setGuestError("");
    };
    const handleAddressFormSuccess = (address) => {
        newAddressRef.current = address?.id || "";
        setShowAddressForm(false);
        fetchAddresses();
    };

    const handleGuestFormChange = (field, value) => {
        setGuestForm((prev) => ({ ...prev, [field]: value }));
    };

    // Client-side validation mirroring what the server enforces — catches
    // obvious mistakes immediately instead of round-tripping to the API.
    // Address fields only matter once we know this is a brand-new account
    // (guestNeedsAddress) — an existing account never needs them here.
    const validateGuestForm = () => {
        const { name, email, phone, street, city, state, postalCode } = guestForm;
        if (!name.trim()) return "Please enter your full name.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return "Please enter a valid email address.";
        }
        const digitsOnly = phone.replace(/\D/g, "");
        if (digitsOnly.length < 10) {
            return "Please enter a valid phone number (at least 10 digits).";
        }
        if (guestNeedsAddress) {
            if (isGift && !guestForm.receiverName.trim()) return "Please enter the receiver's name.";
            if (isGift && !/^(0|91)?[6-9]\d{9}$/.test(guestForm.receiverPhone.replace(/\D/g, ""))) {
                return "Please enter the receiver's 10-digit mobile number.";
            }
            if (!street.trim() || !city.trim() || !state.trim()) {
                return isGift ? "Please fill in the receiver's complete address." : "Please fill in your complete shipping address.";
            }
            if (!/^\d{4,10}$/.test(postalCode.trim())) {
                return "Please enter a valid postal/pincode.";
            }
        }
        return null;
    };

    const buildGuestPayload = () => {
        const { name, email, phone, street, city, state, postalCode, country } = guestForm;
        const payload = {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
        };
        if (guestNeedsAddress) {
            payload.address = {
                isRecipient: isGift,
                name: isGift ? guestForm.receiverName.trim() : name.trim(),
                street: street.trim(),
                city: city.trim(),
                state: state.trim(),
                postalCode: postalCode.trim(),
                country: country.trim() || "India",
                phone: isGift ? guestForm.receiverPhone.trim() : phone.trim(),
            };
        }
        return payload;
    };

    // Existing account: confirm the code, then carry on as a signed-in customer.
    const handleGuestCodeSubmit = async () => {
        if (!/^\d{6}$/.test(guestCode)) {
            setGuestError("Please enter the 6-digit code.");
            return;
        }
        setGuestSubmitting(true);
        try {
            await fetchApi("/users/guest-checkout/verify-otp", {
                method: "POST",
                credentials: "include",
                body: JSON.stringify({ email: guestForm.email.trim().toLowerCase(), otp: guestCode }),
            });
            toast.success("Signed in — continuing to payment");
            await refreshUser();
        } catch (err) {
            setGuestError(err.message || "Could not verify the code. Please try again.");
        } finally {
            setGuestSubmitting(false);
        }
    };

    const handleGuestCodeResend = async () => {
        setGuestError("");
        setGuestSubmitting(true);
        try {
            await fetchApi("/users/guest-checkout/init", {
                method: "POST",
                credentials: "include",
                body: JSON.stringify(buildGuestPayload()),
            });
            setGuestCode("");
            toast.success("If a minute has passed, a new code is on its way.");
        } catch (err) {
            setGuestError(err.message || "Could not send a new code. Please try again.");
        } finally {
            setGuestSubmitting(false);
        }
    };

    const handleGuestCheckoutSubmit = async (e) => {
        e.preventDefault();
        setGuestError("");

        if (guestCodeSent) {
            await handleGuestCodeSubmit();
            return;
        }

        const validationError = validateGuestForm();
        if (validationError) {
            setGuestError(validationError);
            return;
        }

        setGuestSubmitting(true);
        try {
            const response = await fetchApi("/users/guest-checkout/init", {
                method: "POST",
                credentials: "include",
                body: JSON.stringify(buildGuestPayload()),
            });

            if (!response.success) {
                throw new Error(response.message || "Could not continue to checkout");
            }

            if (response.data?.requiresVerification) {
                setGuestCode("");
                setGuestCodeSent(true);
                return;
            }

            toast.success("Account created — continuing to payment");

            // Bring the rest of the app's auth state up to date immediately
            // (isAuthenticated etc.), so this page's own effects (address
            // fetch, Razorpay key fetch) fire without a full page reload.
            newAddressRef.current = response.data?.address?.id || "";
            await refreshUser();
        } catch (err) {
            console.error("Guest checkout error:", err);
            // "A complete shipping address is required" is the server telling
            // us this email is a brand-new account with nothing saved yet —
            // reveal the address fields on this same form instead of a
            // dead-end error.
            if (!guestNeedsAddress && /shipping address is required/i.test(err.message || "")) {
                setGuestNeedsAddress(true);
                return;
            }
            setGuestError(err.message || "Something went wrong. Please try again.");
        } finally {
            setGuestSubmitting(false);
        }
    };

    useEffect(() => {
        if (orderCreated && redirectCountdown > 0) {
            const timer = setTimeout(() => setRedirectCountdown(redirectCountdown - 1), 1000);
            return () => clearTimeout(timer);
        } else if (orderCreated && redirectCountdown === 0) {
            router.push("/account/orders");
        }
    }, [orderCreated, redirectCountdown, router]);

    useEffect(() => {
        if (successAnimation) {
            fireConfetti.celebration();
            const timer = setTimeout(() => {
                setConfettiCannon(true);
                fireConfetti.sides();
            }, 1500);
            return () => clearTimeout(timer);
        }
    }, [successAnimation]);

    const handleSuccessfulPayment = (paymentResponse = null, orderData = null) => {
        if (paymentResponse?.razorpay_payment_id) setPaymentId(paymentResponse.razorpay_payment_id);
        if (orderData?.orderNumber) setOrderNumber(orderData.orderNumber);
        // Prefer the server-confirmed amount actually charged; fall back to the
        // displayed checkout total if the API response didn't include it.
        setPurchaseAmount(
            orderData?.finalAmount !== undefined && orderData?.finalAmount !== null
                ? Number(orderData.finalAmount)
                : payableTotal
        );
        // Must be set together with emptying the cart, otherwise the empty-cart
        // check above sends the buyer to /cart instead of the confirmation.
        setOrderCreated(true);
        setSuccessAnimation(true);
        playSuccessSound();
        clearCart();
        const orderNum = orderData?.orderNumber || orderNumber || "";
        toast.success("Order placed!", {
            duration: 4000,
            icon: <PartyPopper className="h-5 w-5 text-green-500" />,
            description: orderNum ? `Order #${orderNum} received. Redirecting…` : "Redirecting to your orders…",
        });
    };

    const handleCheckout = async () => {
        if (!selectedAddressId) {
            toast.error(isGift ? "Please choose or add the receiver" : "Please select a shipping address");
            document.getElementById("checkout-address")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        if (isGift && (!senderName.trim() || senderPhone.replace(/\D/g, "").length < 8)) {
            toast.error("Please enter your name and mobile number");
            document.getElementById("sender-name")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        if (!delivery) {
            toast.error("Please choose a delivery date and time");
            document.getElementById("delivery-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }

        if (submittingRef.current) return;
        submittingRef.current = true;
        setProcessing(true);
        setError("");

        try {
            const calculatedAmount = payableTotal;
            const amount = Math.max(parseFloat(calculatedAmount.toFixed(2)), 1);

            if (calculatedAmount < 1) {
                toast.info("Minimum order amount is ₹1. Your total has been adjusted.");
            }

            if (paymentMethod === "CASH") {
                toast.loading("Creating your order...", { id: "order-creation", duration: 10000 });
                const orderResponse = await fetchApi("/payment/cash-order", {
                    method: "POST",
                    credentials: "include",
                    body: JSON.stringify({
                        shippingAddressId: selectedAddressId,
                        delivery,
                        ...orderDetails,
                        billingAddressSameAsShipping: true,
                        couponCode: coupon?.code || null,
                        couponId: coupon?.id || null,
                        discountAmount: totals.discount || 0,
                    }),
                });
                toast.dismiss("order-creation");
                if (!orderResponse.success) throw new Error(orderResponse.message || "Failed to create order");
                const orderData = {
                    orderNumber: orderResponse.data.orderNumber,
                    orderId: orderResponse.data.orderId,
                    paymentMethod: orderResponse.data.paymentMethod || "CASH",
                    finalAmount: orderResponse.data.finalAmount,
                };
                setOrderNumber(orderResponse.data.orderNumber);
                setOrderId(orderResponse.data.orderId || "");
                handleSuccessfulPayment(null, orderData);
                return;
            } else if (paymentMethod === "STRIPE" || paymentMethod === "PAYPAL") {
                // Stripe / PayPal: the server starts the payment, we send the customer to the secure page.
                // They come back to /checkout/paytm-return where the order is finished.
                const gwName = paymentMethod === "STRIPE" ? "Stripe" : "PayPal";
                toast.loading(`Opening ${gwName}...`, { id: "card-gw-start", duration: 15000 });
                const gwResponse = await fetchApi("/payment/checkout", {
                    method: "POST",
                    credentials: "include",
                    body: JSON.stringify({
                        currency: "INR",
                        paymentGateway: paymentMethod,
                        shippingAddressId: selectedAddressId,
                        delivery,
                        ...orderDetails,
                        billingAddressSameAsShipping: true,
                        couponCode: coupon?.code || null,
                        couponId: coupon?.id || null,
                    }),
                });
                toast.dismiss("card-gw-start");
                if (!gwResponse.success) throw new Error(gwResponse.message || `Could not start ${gwName} payment`);
                leavingRef.current = true;
                window.location.href = gwResponse.data.paymentUrl;
                return; // the browser leaves for the payment page
            } else if (paymentMethod === "PHONEPE") {
                // PhonePe: the server starts the payment, we send the customer to PhonePe's secure page.
                // PhonePe sends them back to /checkout/paytm-return where the order is finished.
                toast.loading("Opening PhonePe...", { id: "phonepe-start", duration: 15000 });
                const ppResponse = await fetchApi("/payment/checkout", {
                    method: "POST",
                    credentials: "include",
                    body: JSON.stringify({
                        currency: "INR",
                        paymentGateway: "PHONEPE",
                        shippingAddressId: selectedAddressId,
                        delivery,
                        ...orderDetails,
                        billingAddressSameAsShipping: true,
                        couponCode: coupon?.code || null,
                        couponId: coupon?.id || null,
                    }),
                });
                toast.dismiss("phonepe-start");
                if (!ppResponse.success) throw new Error(ppResponse.message || "Could not start PhonePe payment");
                leavingRef.current = true;
                window.location.href = ppResponse.data.paymentUrl;
                return; // the browser leaves for PhonePe
            } else if (paymentMethod === "PAYTM") {
                // Paytm: the server starts the payment, we hand the customer to Paytm's secure page.
                // Paytm sends them back to /checkout/paytm-return where the order is finished.
                toast.loading("Opening Paytm...", { id: "paytm-start", duration: 15000 });
                const paytmResponse = await fetchApi("/payment/checkout", {
                    method: "POST",
                    credentials: "include",
                    body: JSON.stringify({
                        currency: "INR",
                        paymentGateway: "PAYTM",
                        shippingAddressId: selectedAddressId,
                        delivery,
                        ...orderDetails,
                        billingAddressSameAsShipping: true,
                        couponCode: coupon?.code || null,
                        couponId: coupon?.id || null,
                    }),
                });
                toast.dismiss("paytm-start");
                if (!paytmResponse.success) throw new Error(paytmResponse.message || "Could not start Paytm payment");
                const px = paytmResponse.data;
                const form = document.createElement("form");
                form.method = "POST";
                form.action = px.paymentUrl;
                [["mid", px.mid], ["orderId", px.orderId], ["txnToken", px.txnToken]].forEach(([k, v]) => {
                    const input = document.createElement("input");
                    input.type = "hidden";
                    input.name = k;
                    input.value = v;
                    form.appendChild(input);
                });
                document.body.appendChild(form);
                leavingRef.current = true;
                form.submit();
                return; // the browser leaves for Paytm
            } else if (paymentMethod === "RAZORPAY") {
                if (!razorpayKey) {
                    try {
                        const keyResponse = await fetchApi("/payment/razorpay-key", { method: "GET", credentials: "include" });
                        if (keyResponse.success && keyResponse.data?.key) {
                            setRazorpayKey(keyResponse.data.key);
                        } else {
                            throw new Error("Payment gateway key missing.");
                        }
                    } catch {
                        throw new Error("Failed to initialize payment gateway.");
                    }
                }

                toast.loading("Creating your order...", { id: "order-creation", duration: 10000 });
                const orderResponse = await fetchApi("/payment/checkout", {
                    method: "POST",
                    credentials: "include",
                    body: JSON.stringify({
                        amount,
                        currency: "INR",
                        paymentGateway: "RAZORPAY",
                        shippingAddressId: selectedAddressId,
                        delivery,
                        ...orderDetails,
                        couponCode: coupon?.code || null,
                        couponId: coupon?.id || null,
                        discountAmount: totals.discount || 0,
                    }),
                });
                toast.dismiss("order-creation");
                if (!orderResponse.success) throw new Error(orderResponse.message || "Failed to create order");

                toast.success("Order created! Redirecting to payment…", { duration: 2000 });
                const razorpayOrder = orderResponse.data;
                setOrderId(razorpayOrder.id);

                toast.loading("Loading payment gateway...", { id: "payment-gateway", duration: 5000 });
                const loaded = await loadScript("https://checkout.razorpay.com/v1/checkout.js");
                toast.dismiss("payment-gateway");
                if (!loaded) throw new Error("Payment gateway failed to load.");

                let currentKey = razorpayKey;
                if (!currentKey) {
                    try {
                        const keyResponse = await fetchApi("/payment/razorpay-key", { method: "GET", credentials: "include" });
                        if (keyResponse.success && keyResponse.data?.key) {
                            currentKey = keyResponse.data.key;
                            setRazorpayKey(currentKey);
                        }
                    } catch (err) {
                        console.error("Failed to fetch Razorpay key:", err);
                    }
                }
                if (!currentKey) throw new Error("Razorpay gateway keys are misconfigured.");

                const options = {
                    key: currentKey,
                    amount: razorpayOrder.amount,
                    currency: razorpayOrder.currency,
                    name: "Florbloom",
                    description: "Florbloom - Premium Fashion",
                    order_id: razorpayOrder.id,
                    prefill: {
                        name: user?.name || "",
                        email: user?.email || "",
                        contact: user?.phone || "",
                    },
                    handler: async function (response) {
                        setProcessing(true);
                        toast.loading("Verifying payment...", { id: "payment-verification", duration: 10000 });
                        try {
                            const verificationResponse = await fetchApi("/payment/verify", {
                                method: "POST",
                                credentials: "include",
                                body: JSON.stringify({
                                    razorpay_order_id: response.razorpay_order_id,
                                    razorpay_payment_id: response.razorpay_payment_id,
                                    razorpay_signature: response.razorpay_signature,
                                    razorpayOrderId: response.razorpay_order_id,
                                    razorpayPaymentId: response.razorpay_payment_id,
                                    razorpaySignature: response.razorpay_signature,
                                    shippingAddressId: selectedAddressId,
                                    billingAddressSameAsShipping: true,
                                    couponCode: coupon?.code || null,
                                    couponId: coupon?.id || null,
                                    discountAmount: totals.discount || 0,
                                }),
                            });
                            toast.dismiss("payment-verification");
                            if (verificationResponse.success) {
                                toast.success("Payment verified!", { duration: 3000 });
                                setOrderId(verificationResponse.data.orderId);
                                handleSuccessfulPayment(response, verificationResponse.data);
                            } else {
                                throw new Error(verificationResponse.message || "Payment verification failed");
                            }
                        } catch (error) {
                            console.error("Payment verification error:", error);
                            toast.dismiss("payment-verification");
                            setError(error.message || "Payment verification failed");
                            toast.error(error.message || "Verification failed. Please contact support.");
                            setProcessing(false);
                        }
                    },
                    theme: { color: "#000000" },
                    modal: { ondismiss: () => setProcessing(false) },
                };

                const razorpay = new window.Razorpay(options);
                razorpay.open();
            }
        } catch (error) {
            console.error("Checkout error:", error);
            toast.dismiss("order-creation");
            toast.dismiss("payment-gateway");
            toast.dismiss("payment-verification");
            setError(error.message || "Checkout failed");
            toast.error(error.message || "Checkout failed. Please try again.");
            refreshDelivery(); // the slot may have just filled up or closed
        } finally {
            if (!leavingRef.current) {
                submittingRef.current = false;
                setProcessing(false);
            }
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
                <div className="w-8 h-8 border border-black/10 border-t-black rounded-full animate-spin" />
                <p className="text-[10px] text-black/60 uppercase tracking-[0.2em] font-medium">Loading Checkout</p>
            </div>
        );
    }

    // Guest (not signed in): collect name/email/phone/address right here.
    // Submitting creates or reuses an account behind the scenes and signs the
    // browser in, after which this same page continues as normal checkout.
    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-white py-10 sm:py-16 px-4">
                <div className="max-w-lg mx-auto">
                    <Link href="/cart" className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-black/60 hover:text-black transition-colors mb-6">
                        <ArrowLeft className="h-3 w-3" strokeWidth={1.5} />
                        Back to Cart
                    </Link>
                    <h1 className="text-2xl sm:text-3xl font-light text-black tracking-tight mb-1">Checkout</h1>
                    <p className="text-[11px] text-black/60 mb-8 uppercase tracking-widest">
                        Enter your details to continue
                    </p>

                    {guestError && (
                        <div className="mb-6 p-4 bg-red-50/50 border border-red-100 rounded-lg flex items-start gap-3 text-xs text-red-600">
                            <AlertCircle className="flex-shrink-0 mt-0.5 h-4 w-4" />
                            <p>{guestError}</p>
                        </div>
                    )}

                    <form onSubmit={handleGuestCheckoutSubmit} className="space-y-5">
                        {guestCodeSent && (
                        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6 space-y-4">
                            <h2 className="text-base text-black font-medium pb-3 border-b border-black/5">
                                Confirm It&apos;s You
                            </h2>
                            <p className="text-xs text-black/50 leading-relaxed">
                                You already have an account with {guestForm.email}. Enter the 6-digit code we just sent you to continue with your saved details.
                            </p>
                            <div>
                                <label htmlFor="guest-code" className="block text-[13px] text-black/70 mb-1.5">Verification Code</label>
                                <input
                                    id="guest-code"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    autoFocus
                                    required
                                    maxLength={6}
                                    value={guestCode}
                                    onChange={(e) => setGuestCode(e.target.value.replace(/\D/g, ""))}
                                    className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm tracking-[0.3em] focus:outline-none focus:border-black/30"
                                />
                            </div>
                            <div className="flex items-center justify-between text-xs">
                                <button type="button" disabled={guestSubmitting} onClick={handleGuestCodeResend} className="underline text-black/60 hover:text-black disabled:opacity-40">
                                    Send a new code
                                </button>
                                <button
                                    type="button"
                                    disabled={guestSubmitting}
                                    onClick={() => { setGuestCodeSent(false); setGuestCode(""); setGuestError(""); }}
                                    className="underline text-black/60 hover:text-black disabled:opacity-40"
                                >
                                    Use a different email
                                </button>
                            </div>
                        </div>
                        )}

                        {!guestCodeSent && <OrderForChoice value={isGift ? "GIFT" : "SELF"} giftAvailable={giftAvailable} onChange={handleOrderForChange} />}

                        {!guestCodeSent && (
                        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6 space-y-4">
                            <h2 className="text-base text-black font-medium pb-3 border-b border-black/5">
                                {isGift ? "Your Details (Sender)" : "Your Details"}
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <label className="block text-[13px] text-black/70 mb-1.5">Full Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={guestForm.name}
                                        onChange={(e) => handleGuestFormChange("name", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                        placeholder="Your full name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[13px] text-black/70 mb-1.5">Email</label>
                                    <input
                                        type="email"
                                        required
                                        value={guestForm.email}
                                        onChange={(e) => handleGuestFormChange("email", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                        placeholder="you@example.com"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[13px] text-black/70 mb-1.5">Phone</label>
                                    <input
                                        type="tel"
                                        required
                                        value={guestForm.phone}
                                        onChange={(e) => handleGuestFormChange("phone", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                        placeholder="10-digit mobile number"
                                    />
                                </div>
                            </div>
                            <p className="text-[13px] text-black/60 leading-relaxed">
                                We&apos;ll create an account with this email so you can track your order. No password needed. If you already have one, we&apos;ll email you a code to sign in.
                            </p>
                        </div>
                        )}

                        {guestNeedsAddress && !guestCodeSent && (
                        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6 space-y-4">
                            <h2 className="text-base text-black font-medium pb-3 border-b border-black/5 flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                {isGift ? "Receiver's Details" : "Shipping Address"}
                            </h2>
                            <p className="text-[13px] text-black/60 leading-relaxed -mt-1">
                                {isGift ? "Who is the gift for, and where should it go?" : "Where should we deliver your order?"}
                            </p>
                            {isGift && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="receiver-name" className="block text-[13px] text-black/70 mb-1.5">Receiver&apos;s Name</label>
                                        <input
                                            id="receiver-name"
                                            type="text"
                                            required
                                            maxLength={80}
                                            value={guestForm.receiverName}
                                            onChange={(e) => handleGuestFormChange("receiverName", e.target.value)}
                                            className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="receiver-phone" className="block text-[13px] text-black/70 mb-1.5">Receiver&apos;s Phone</label>
                                        <input
                                            id="receiver-phone"
                                            type="tel"
                                            required
                                            value={guestForm.receiverPhone}
                                            onChange={(e) => handleGuestFormChange("receiverPhone", e.target.value)}
                                            className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                            placeholder="10-digit mobile number"
                                        />
                                    </div>
                                </div>
                            )}
                            <div>
                                <label className="block text-[13px] text-black/70 mb-1.5">Street Address</label>
                                <input
                                    type="text"
                                    required
                                    value={guestForm.street}
                                    onChange={(e) => handleGuestFormChange("street", e.target.value)}
                                    className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                    placeholder="House no., street, area"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[13px] text-black/70 mb-1.5">City</label>
                                    <input
                                        type="text"
                                        required
                                        value={guestForm.city}
                                        onChange={(e) => handleGuestFormChange("city", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[13px] text-black/70 mb-1.5">State</label>
                                    <input
                                        type="text"
                                        required
                                        value={guestForm.state}
                                        onChange={(e) => handleGuestFormChange("state", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[13px] text-black/70 mb-1.5">Pincode</label>
                                    <input
                                        type="text"
                                        required
                                        value={guestForm.postalCode}
                                        onChange={(e) => handleGuestFormChange("postalCode", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[13px] text-black/70 mb-1.5">Country</label>
                                    <input
                                        type="text"
                                        value={guestForm.country}
                                        onChange={(e) => handleGuestFormChange("country", e.target.value)}
                                        className="w-full px-3 py-2.5 border border-black/20 rounded-md text-sm focus:outline-none focus:border-black/30"
                                    />
                                </div>
                            </div>
                        </div>
                        )}

                        <button
                            type="submit"
                            disabled={guestSubmitting}
                            className="w-full bg-black text-white text-[10px] uppercase tracking-[0.2em] font-medium py-3.5 rounded-md hover:bg-black/80 transition-all duration-300 disabled:opacity-40 active:scale-[0.99] flex items-center justify-center gap-2"
                        >
                            {guestSubmitting ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    {guestNeedsAddress ? "Continuing…" : "Checking…"}
                                </>
                            ) : guestCodeSent ? (
                                "Verify & Continue"
                            ) : guestNeedsAddress ? (
                                "Continue to Payment"
                            ) : (
                                "Continue"
                            )}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    if (loadingAddresses) {
        return (
            <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
                <div className="w-8 h-8 border border-black/10 border-t-black rounded-full animate-spin" />
                <p className="text-[10px] text-black/60 uppercase tracking-[0.2em] font-medium">Loading Checkout</p>
            </div>
        );
    }

    if (orderCreated) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center py-20 px-4">
                <PurchaseTracking order={{ orderNumber, finalAmount: purchaseAmount }} />
                <div className="max-w-lg w-full text-center">
                    <div className="w-20 h-20 mx-auto mb-8 border border-green-100 rounded-full flex items-center justify-center bg-green-50/50">
                        <PartyPopper className="h-10 w-10 text-green-600" strokeWidth={1} />
                    </div>
                    <h1 className="text-3xl font-light text-black mb-2 tracking-tight">Order Placed</h1>
                    {orderNumber && (
                        <p className="text-[11px] text-black/60 uppercase tracking-[0.2em] font-medium mb-4">
                            Order #{orderNumber}
                        </p>
                    )}
                    <div className="inline-flex items-center gap-2 bg-green-50/50 border border-green-100 px-4 py-2 rounded-full mb-6">
                        <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                        <span className="text-[10px] font-medium text-green-700 uppercase tracking-wider">{paymentMethod === "CASH" ? "Pay on Delivery" : "Payment Received"}</span>
                    </div>
                    <p className="text-[13px] text-black/60 font-light leading-relaxed max-w-sm mx-auto mb-8">
                        Thank you for your order. A confirmation email has been sent to your registered address.
                    </p>
                    <div className="flex items-center justify-center gap-2 text-[10px] text-black/60 mb-8">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Redirecting in {redirectCountdown}s · <Link href="/account/orders" className="underline hover:text-black">Go now</Link></span>
                    </div>
                    <div className="flex justify-center gap-3">
                        <Link href="/account/orders">
                            <button className="bg-black text-white text-[10px] uppercase tracking-[0.2em] font-medium px-6 py-3 hover:bg-black/80 transition-all">
                                My Orders
                            </button>
                        </Link>
                        <Link href="/products">
                            <button className="border border-black/10 text-black text-[10px] uppercase tracking-[0.2em] font-medium px-6 py-3 hover:border-black/30 transition-all">
                                Continue Shopping
                            </button>
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-white pb-20 sm:pb-24">
            {/* Processing Overlay */}
            {processing && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
                    <div className="bg-white p-8 max-w-sm mx-4 text-center space-y-4 border border-black/5 rounded-lg">
                        <div className="w-12 h-12 mx-auto border border-black/10 rounded-full flex items-center justify-center">
                            <Loader2 className="h-6 w-6 text-black animate-spin" />
                        </div>
                        <h3 className="text-base text-black font-medium">Processing</h3>
                        <p className="text-[11px] text-black/60 font-light">Do not close this window</p>
                    </div>
                </div>
            )}

            <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16">
                {/* Header */}
                <div className="mb-8 sm:mb-12">
                    <Link href="/cart" className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-black/60 hover:text-black transition-colors mb-4 sm:mb-6">
                        <ArrowLeft className="h-3 w-3" strokeWidth={1.5} />
                        Back to Cart
                    </Link>
                    <h1 className="text-2xl sm:text-3xl font-light text-black tracking-tight">Checkout</h1>
                    <p className="text-[11px] text-black/60 mt-1 uppercase tracking-widest">Secure · Encrypted · SSL</p>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-50/50 border border-red-100 rounded-lg flex items-start gap-3 text-xs text-red-600">
                        <AlertCircle className="flex-shrink-0 mt-0.5 h-4 w-4" />
                        <div>
                            <p className="font-medium uppercase tracking-wider text-[10px]">Payment Error</p>
                            <p className="mt-0.5 text-[11px]">{error}</p>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                    {/* Left Column */}
                    <div className="lg:col-span-8 space-y-5">
                        <OrderForChoice value={isGift ? "GIFT" : "SELF"} giftAvailable={giftAvailable} onChange={handleOrderForChange} />
                        {isGift && <SenderDetails name={senderName} phone={senderPhone} email={user?.email} onChange={updateGift} />}

                        {/* Address */}
                        <div id="checkout-address" className="bg-white border border-black/5 rounded-lg p-5 sm:p-6">
                            <div className="flex items-center justify-between mb-5 pb-4 border-b border-black/5">
                                <h2 className="text-base text-black font-medium flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                    {isGift ? "Receiver's Details" : "Shipping Address"}
                                </h2>
                                {visibleAddresses.length > 0 && <button
                                    onClick={() => setShowAddressForm(!showAddressForm)}
                                    className="text-[10px] uppercase tracking-widest text-black/60 hover:text-black transition-colors flex items-center gap-1 font-medium"
                                >
                                    {showAddressForm ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                                    {showAddressForm ? "Cancel" : "Add New"}
                                </button>}
                            </div>

                            {addressFormOpen && (
                                <div className="mb-5">
                                    <AddressForm
                                        key={orderFor}
                                        isRecipient={isGift}
                                        defaultPincode={deliveryPincode || ""}
                                        onSuccess={handleAddressFormSuccess}
                                        onCancel={visibleAddresses.length > 0 ? () => setShowAddressForm(false) : undefined}
                                        isInline={true}
                                    />
                                </div>
                            )}

                            {isGift && !selectedAddressId && visibleAddresses.length > 0 && !showAddressForm && (
                                <p className="text-[13px] text-black/70 mb-3">Choose who to send it to, or add someone new.</p>
                            )}
                            {visibleAddresses.length > 0 && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {visibleAddresses.map((address) => {
                                        const selected = selectedAddressId === address.id;
                                        return (
                                            <div
                                                key={address.id}
                                                onClick={() => handleAddressSelect(address.id)}
                                                className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${
                                                    selected
                                                        ? "border-black bg-black/[0.02]"
                                                        : "border-black/5 hover:border-black/20 bg-white"
                                                }`}
                                            >
                                                <div className="flex justify-between items-center mb-2">
                                                    <span className="text-sm text-black font-medium">{address.name}</span>
                                                    {address.isDefault && (
                                                        <span className="text-[8px] uppercase tracking-[0.15em] bg-black text-white px-2 py-0.5 rounded-sm font-medium">
                                                            Default
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[13px] text-black/70 leading-relaxed mb-3">
                                                    <p>{address.street}</p>
                                                    <p>{address.city}, {address.state} {address.postalCode}</p>
                                                    <p>{address.country}</p>
                                                    {address.phone && <p className="mt-1 text-black/50 font-medium">{address.phone}</p>}
                                                </div>
                                                <div className="flex items-center gap-2 pt-2 border-t border-black/5">
                                                    <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${selected ? "border-black" : "border-black/20"}`}>
                                                        {selected && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                                    </div>
                                                    <span className="text-[10px] text-black/60 font-medium">{isGift ? "Send here" : "Ship here"}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Delivery date and time */}
                        <div id="delivery-picker" className="bg-white border border-black/5 rounded-lg p-5 sm:p-6">
                            <h2 className="text-base text-black font-medium mb-5 pb-4 border-b border-black/5">
                                Delivery Date &amp; Time
                            </h2>
                            {selectedPincode ? (
                                <DeliveryPicker lockedPincode={selectedPincode} />
                            ) : (
                                <p className="text-[13px] text-black/60">{isGift ? "Choose the receiver to see delivery times." : "Select a shipping address to see delivery times."}</p>
                            )}
                        </div>

                        <MessageAndNote isGift={isGift} hideSender={gift.hideSender} note={gift.notes} onChange={updateGift} />

                        {/* Payment */}
                        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6">
                            <h2 className="text-base text-black font-medium mb-5 pb-4 border-b border-black/5">
                                Payment Method
                            </h2>
                            {isGift && <p className="text-[13px] text-black/70 mb-3">Gifts are paid online, so the receiver is never asked for cash.</p>}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {paymentSettings.razorpayEnabled && (
                                    <div
                                        onClick={() => handlePaymentMethodSelect("RAZORPAY")}
                                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${
                                            paymentMethod === "RAZORPAY"
                                                ? "border-black bg-black/[0.02]"
                                                : "border-black/5 hover:border-black/20 bg-white"
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${paymentMethod === "RAZORPAY" ? "border-black" : "border-black/20"}`}>
                                                {paymentMethod === "RAZORPAY" && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                            </div>
                                            <CreditCard className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-sm text-black font-medium">Card / UPI / NetBanking</h3>
                                        <p className="text-[13px] text-black/60 mt-1">Secure payment via Razorpay</p>
                                    </div>
                                )}
                                {paymentSettings.paytmEnabled && (
                                    <div
                                        onClick={() => handlePaymentMethodSelect("PAYTM")}
                                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${paymentMethod === "PAYTM" ? "border-black bg-black/[0.02]" : "border-black/5 hover:border-black/20 bg-white"}`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${paymentMethod === "PAYTM" ? "border-black" : "border-black/20"}`}>
                                                {paymentMethod === "PAYTM" && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                            </div>
                                            <Wallet className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-sm text-black font-medium">UPI / Cards / Paytm Wallet</h3>
                                        <p className="text-[13px] text-black/60 mt-1">Secure payment via Paytm</p>
                                    </div>
                                )}
                                {paymentSettings.phonepeEnabled && (
                                    <div
                                        onClick={() => handlePaymentMethodSelect("PHONEPE")}
                                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${paymentMethod === "PHONEPE" ? "border-black bg-black/[0.02]" : "border-black/5 hover:border-black/20 bg-white"}`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${paymentMethod === "PHONEPE" ? "border-black" : "border-black/20"}`}>
                                                {paymentMethod === "PHONEPE" && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                            </div>
                                            <CreditCard className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-sm text-black font-medium">PhonePe / UPI / Cards</h3>
                                        <p className="text-[13px] text-black/60 mt-1">Secure payment via PhonePe</p>
                                    </div>
                                )}
                                {paymentSettings.stripeEnabled && (
                                    <div
                                        onClick={() => handlePaymentMethodSelect("STRIPE")}
                                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${paymentMethod === "STRIPE" ? "border-black bg-black/[0.02]" : "border-black/5 hover:border-black/20 bg-white"}`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${paymentMethod === "STRIPE" ? "border-black" : "border-black/20"}`}>
                                                {paymentMethod === "STRIPE" && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                            </div>
                                            <CreditCard className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-sm text-black font-medium">Credit / Debit Card</h3>
                                        <p className="text-[13px] text-black/60 mt-1">Secure payment via Stripe</p>
                                    </div>
                                )}
                                {paymentSettings.paypalEnabled && (
                                    <div
                                        onClick={() => handlePaymentMethodSelect("PAYPAL")}
                                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${paymentMethod === "PAYPAL" ? "border-black bg-black/[0.02]" : "border-black/5 hover:border-black/20 bg-white"}`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${paymentMethod === "PAYPAL" ? "border-black" : "border-black/20"}`}>
                                                {paymentMethod === "PAYPAL" && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                            </div>
                                            <CreditCard className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-sm text-black font-medium">PayPal</h3>
                                        <p className="text-[13px] text-black/60 mt-1">Pay with PayPal or a card</p>
                                    </div>
                                )}
                                {paymentSettings.cashEnabled && !isGift && (
                                    <div
                                        onClick={() => handlePaymentMethodSelect("CASH")}
                                        className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 ${
                                            paymentMethod === "CASH"
                                                ? "border-black bg-black/[0.02]"
                                                : "border-black/5 hover:border-black/20 bg-white"
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${paymentMethod === "CASH" ? "border-black" : "border-black/20"}`}>
                                                {paymentMethod === "CASH" && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                                            </div>
                                            <Wallet className="h-4 w-4 text-black/60" strokeWidth={1.5} />
                                        </div>
                                        <h3 className="text-sm text-black font-medium">Cash on Delivery</h3>
                                        <p className="text-[13px] text-black/60 mt-1">Pay upon delivery</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Recommended products */}
                        <CheckoutRecommendations title="Add to Your Order" />
                    </div>

                    {/* Right Column - Summary */}
                    <div className="lg:col-span-4 lg:sticky lg:top-40">
                        <div className="bg-white border border-black/5 rounded-lg p-5 sm:p-6">
                            <h2 className="text-base text-black font-medium mb-5 pb-4 border-b border-black/5">
                                Order Summary
                            </h2>

                            {/* Items */}
                            <div className="max-h-52 overflow-y-auto space-y-3 mb-5 pb-5 border-b border-black/5">
                                {cart.items?.map((item) => {
                                    const isBundle = item.cartItemType === "BUNDLE";
                                    let img, name;

                                    if (isBundle) {
                                        img = item.bundleData?.selectedProducts?.[0]?.image || item.bundleCampaign?.banner;
                                        name = item.bundleCampaign?.title || "Bundle";
                                    } else {
                                        img = item.variant?.images?.[0]?.url || item.product?.image || item.image;
                                        name = item.productName || item.product?.name;
                                    }

                                    return (
                                        <div key={item.id} className="flex items-center gap-3">
                                            <div className="relative w-10 h-12 bg-black/[0.02] border border-black/5 rounded-md overflow-hidden flex-shrink-0">
                                                <Image src={getImageUrl(img)} alt="" fill className="object-cover" />
                                                {isBundle && (
                                                    <div className="absolute top-0 left-0 bg-black text-white text-[5px] font-bold px-1 py-0.5 rounded-br-sm">
                                                        BUNDLE
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-[10px] text-black/70 uppercase tracking-wider truncate font-medium">{name}</h4>
                                                {isBundle && item.bundleData?.selectedProducts?.length > 0 && (
                                                    <p className="text-[9px] text-black/60 mt-0.5">{item.bundleData.selectedProducts.length} items</p>
                                                )}
                                                {!isBundle && (
                                                    <p className="text-[9px] text-black/60 mt-0.5">Qty: {item.quantity}</p>
                                                )}
                                                {!isBundle && variantText(item.variant) && (
                                                    <p className="mt-1 text-[13px] leading-snug text-black/70">{variantText(item.variant)}</p>
                                                )}
                                                <PersonalisationRows rows={item.personalisation} className="mt-1" />
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[11px] text-black font-medium">{fmt(item.subtotal)}</span>
                                                {isBundle && item.bundleData?.actualPrice > item.bundleData?.bundlePrice && (
                                                    <p className="text-[8px] text-black/20 line-through">{fmt(item.bundleData.actualPrice)}</p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Coupon */}
                            {coupon && (
                                <div className="flex items-center justify-between bg-green-50/50 border border-green-100 p-2.5 rounded-md mb-4">
                                    <div className="flex items-center gap-2">
                                        <Tag className="h-3 w-3 text-green-600" />
                                        <span className="text-[10px] text-green-700 font-medium uppercase tracking-wider">{coupon.code}</span>
                                    </div>
                                    <span className="text-[10px] text-green-600 font-medium">-{fmt(totals.discount)}</span>
                                </div>
                            )}

                            {/* Breakdown */}
                            <div className="space-y-2.5 text-[11px] mb-4 pb-4 border-b border-black/5">
                                <div className="flex justify-between">
                                    <span className="text-black/60 uppercase tracking-wider">Subtotal</span>
                                    <span className="font-medium text-black">{fmt(totals.subtotal)}</span>
                                </div>
                                {totals.discount > 0 && (
                                    <div className="flex justify-between text-green-600">
                                        <span className="uppercase tracking-wider">Discount</span>
                                        <span className="font-medium">-{fmt(totals.discount)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-black/60 uppercase tracking-wider">Tax (0%)</span>
                                    <span className="font-medium text-black">{fmt(0)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-black/60 uppercase tracking-wider">Delivery</span>
                                    {totals.shipping > 0 ? (
                                        <span className="font-medium text-black">{fmt(totals.shipping)}</span>
                                    ) : deliverySlot ? (
                                        <span className="font-medium text-green-600 uppercase tracking-widest text-[10px]">Free</span>
                                    ) : (
                                        <span className="text-black/60">Choose a slot</span>
                                    )}
                                </div>
                                {codCharge > 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-black/60 uppercase tracking-wider">COD Charge</span>
                                        <span className="font-medium text-black">{fmt(codCharge)}</span>
                                    </div>
                                )}
                                {(paymentMethod === "RAZORPAY" || paymentMethod === "PAYTM" || paymentMethod === "PHONEPE" || paymentMethod === "STRIPE" || paymentMethod === "PAYPAL") && prepaidDiscountAmount > 0 && (
                                    <div className="flex justify-between text-green-600">
                                        <span className="uppercase tracking-wider">Online Payment Discount ({prepaidDiscountPercent}%)</span>
                                        <span className="font-medium">-{fmt(prepaidDiscountAmount)}</span>
                                    </div>
                                )}
                            </div>

                            {/* Total */}
                            <div className="flex justify-between items-baseline mb-5">
                                <span className="text-[11px] uppercase tracking-[0.15em] text-black/50 font-medium">Total</span>
                                <span className="text-xl font-light text-black">{fmt(payableTotal)}</span>
                            </div>

                            {paymentMethod === "CASH" && prepaidDiscountPercent > 0 && (
                                <p className="text-[10px] text-[#8A63C7] text-center mb-4 -mt-2">
                                    Pay online instead and save {prepaidDiscountPercent}% ({fmt(prepaidDiscountAmount)})
                                </p>
                            )}

                            {foreign && (
                                <p className="text-[10px] text-black/60 text-center mb-4 -mt-2">
                                    Prices are shown in {foreign.currency} for this payment method.
                                </p>
                            )}

                            {/* Pay Button */}
                            <button
                                onClick={handleCheckout}
                                disabled={processing || !selectedAddressId}
                                className="w-full bg-black text-white text-[10px] uppercase tracking-[0.2em] font-medium py-3.5 rounded-md hover:bg-black/80 transition-all duration-300 disabled:opacity-30 active:scale-[0.99]"
                            >
                                {processing ? "Processing…" : paymentMethod === "CASH" ? `Place Order · ${fmt(payableTotal)}` : `Pay ${fmt(payableTotal)}`}
                            </button>

                            <p className="text-[9px] text-black/20 text-center mt-3">
                                256-bit SSL encrypted
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
