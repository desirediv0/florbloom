import crypto from "crypto";
import { notifyCustomer } from "../utils/notify.js";
import { queueQuickBooksSync } from "../utils/quickbooks.js";
import Razorpay from "razorpay";
import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import sendEmail from "../utils/sendEmail.js";
import { getOrderConfirmationTemplate, getAdminNewOrderTemplate, getOrderCancelledTemplate, getAdminOrderCancelledTemplate } from "../email/temp/EmailTemplate.js";
import { getFileUrl } from "../utils/deleteFromS3.js";
import { processReferralReward } from "./referral.controller.js";
import { decrypt } from "../utils/encryption.js";
import { dispatchOrderForShipping } from "../utils/shipping.js";
import { calculateCouponDiscount, cartItemsToDiscountInput } from "../utils/couponDiscount.js";
import { resolveOrderCoupon } from "../utils/orderCoupon.js";
import { assertStockForAll, createCartSnapshot, loadSnapshotItems, removeSnapshotFromCart } from "../utils/cartSnapshot.js";
import { calculateSlabPrice, buildUnitPriceFn, splitBundlePrice } from "../utils/slabPrice.js";
import { firstCheck } from "../utils/paymentChecks.js";
import { assertMOQ } from "../utils/moq.js";
import { describeDelivery, resolveOrderDelivery } from "../utils/delivery.js";
import { readOrderFor } from "../utils/orderGift.js";
import { personalisationHtml } from "../utils/personalisation.js";
import { initiatePhonePeRefund, initiatePhonePePayment, getPhonePeStatus, mapPhonePeMethod } from "../utils/phonepe.js";
import { stripeCreateSession, stripeGetStatus, stripeRefund, mapStripeMethod, paypalCreateOrder, paypalGetStatus, paypalRefund, toCharge } from "../utils/stripePaypal.js";
import { initiatePaytmRefund, initiatePaytmTransaction, getPaytmTransactionStatus, verifyPaytmCallback, mapPaytmMethod, defaultWebsite } from "../utils/paytm.js";


export async function getPaymentGatewayConfig(userId = null, gateway = "RAZORPAY") {

  let paymentSettings;

  if (userId) {

    paymentSettings = await prisma.paymentGatewaySetting.findUnique({
      where: {
        userId_gateway: {
          userId,
          gateway: gateway.toUpperCase(),
        },
      },
    });
  }

  if (!paymentSettings) {
    paymentSettings = await prisma.paymentGatewaySetting.findFirst({
      where: {
        gateway: gateway.toUpperCase(),
        isActive: true,
      },
    });
  }

  if (!paymentSettings || !paymentSettings.isActive) {
    throw new ApiError(
      400,
      `Payment gateway ${gateway} is not configured or not active. Please configure payment gateway keys in admin settings.`
    );
  }

  if (gateway.toUpperCase() === "RAZORPAY") {
    if (!paymentSettings.razorpayKeyId || !paymentSettings.razorpayKeySecret) {
      throw new ApiError(400, "Razorpay keys are not configured. Please configure Razorpay Key ID and Key Secret in Payment Gateway Settings.");
    }

    let decryptedSecret;
    try {
      decryptedSecret = decrypt(paymentSettings.razorpayKeySecret);
      if (!decryptedSecret || decryptedSecret.trim() === "") {
        throw new Error("Decrypted secret is empty");
      }
    } catch (decryptError) {
      console.error("Error decrypting Razorpay key secret:", decryptError);
      throw new ApiError(400, "Failed to decrypt Razorpay key secret. Please reconfigure your Razorpay keys.");
    }

    let razorpayInstance;
    try {
      razorpayInstance = new Razorpay({
        key_id: paymentSettings.razorpayKeyId,
        key_secret: decryptedSecret,
      });
    } catch (razorpayError) {
      console.error("Error initializing Razorpay:", razorpayError);
      throw new ApiError(400, `Failed to initialize Razorpay: ${razorpayError.message || "Invalid keys"}`);
    }

    return {
      razorpayInstance,
      paymentSettings: {
        gateway: paymentSettings.gateway,
        mode: paymentSettings.mode,
        userId: paymentSettings.userId,
        razorpayKeyId: paymentSettings.razorpayKeyId,
        razorpayKeySecret: decryptedSecret,
      },
    };
  }

  if (gateway.toUpperCase() === "PAYTM") {
    if (!paymentSettings.paytmMerchantId || !paymentSettings.paytmMerchantKey) {
      throw new ApiError(400, "Paytm keys are not configured. Add the Paytm Merchant ID and Merchant Key in Payment Gateway Settings.");
    }
    let merchantKey;
    try {
      merchantKey = decrypt(paymentSettings.paytmMerchantKey);
      if (!merchantKey) throw new Error("empty");
    } catch {
      throw new ApiError(400, "Failed to decrypt the Paytm Merchant Key. Please save the Paytm keys again.");
    }
    return {
      razorpayInstance: null,
      paymentSettings: {
        gateway: "PAYTM",
        mode: paymentSettings.mode,
        userId: paymentSettings.userId,
        merchantId: paymentSettings.paytmMerchantId,
        merchantKey,
        website: paymentSettings.paytmWebsite || defaultWebsite(paymentSettings.mode),
      },
    };
  }

  if (gateway.toUpperCase() === "STRIPE") {
    if (!paymentSettings.stripeSecretKey) {
      throw new ApiError(400, "Stripe keys are not configured. Add the Stripe secret key in Payment Gateway Settings.");
    }
    let secretKey;
    try {
      secretKey = decrypt(paymentSettings.stripeSecretKey);
      if (!secretKey) throw new Error("empty");
    } catch {
      throw new ApiError(400, "Failed to decrypt the Stripe secret key. Please save the Stripe keys again.");
    }
    return {
      razorpayInstance: null,
      paymentSettings: {
        gateway: "STRIPE",
        mode: paymentSettings.mode,
        userId: paymentSettings.userId,
        secretKey,
        gatewayCurrency: paymentSettings.gatewayCurrency,
        currencyRate: paymentSettings.currencyRate,
      },
    };
  }

  if (gateway.toUpperCase() === "PAYPAL") {
    if (!paymentSettings.paypalClientId || !paymentSettings.paypalClientSecret) {
      throw new ApiError(400, "PayPal keys are not configured. Add the PayPal Client ID and Secret in Payment Gateway Settings.");
    }
    let clientSecret;
    try {
      clientSecret = decrypt(paymentSettings.paypalClientSecret);
      if (!clientSecret) throw new Error("empty");
    } catch {
      throw new ApiError(400, "Failed to decrypt the PayPal secret. Please save the PayPal keys again.");
    }
    return {
      razorpayInstance: null,
      paymentSettings: {
        gateway: "PAYPAL",
        mode: paymentSettings.mode,
        userId: paymentSettings.userId,
        clientId: paymentSettings.paypalClientId,
        clientSecret,
        gatewayCurrency: paymentSettings.gatewayCurrency,
        currencyRate: paymentSettings.currencyRate,
      },
    };
  }

  // For PhonePe, return settings without Razorpay instance
  return {
    razorpayInstance: null,
    paymentSettings: {
      gateway: paymentSettings.gateway,
      mode: paymentSettings.mode,
      userId: paymentSettings.userId,
      phonepeMerchantId: paymentSettings.phonepeMerchantId,
      phonepeSaltKey: paymentSettings.phonepeSaltKey
        ? decrypt(paymentSettings.phonepeSaltKey)
        : null,
      phonepeSaltIndex: paymentSettings.phonepeSaltIndex,
    },
  };
}

// Admin tool: find Razorpay payments that were captured (money actually
// taken) but have no matching RazorpayPayment/Order row in our database —
// e.g. because paymentVerification threw after Razorpay already confirmed
// the charge (server crash, empty-cart race, etc). These are real customer
// payments sitting in Razorpay with no corresponding order on our side and
// need manual follow-up (create the order from what the customer says they
// bought, or refund).
export const reconcileMissingOrders = asyncHandler(async (req, res) => {
  const { days = 7 } = req.query;

  const { razorpayInstance } = await getPaymentGatewayConfig(null, "RAZORPAY");
  if (!razorpayInstance) {
    throw new ApiError(400, "Razorpay is not configured");
  }

  const to = Math.floor(Date.now() / 1000);
  const from = to - parseInt(days, 10) * 24 * 60 * 60;

  // Razorpay paginates 100 at a time — page through the whole window.
  const allPayments = [];
  let skip = 0;
  while (true) {
    const page = await razorpayInstance.payments.all({
      from,
      to,
      count: 100,
      skip,
    });
    allPayments.push(...page.items);
    if (page.items.length < 100) break;
    skip += 100;
  }

  const captured = allPayments.filter((p) => p.status === "captured");

  const paymentIds = captured.map((p) => p.id);
  const existing = await prisma.razorpayPayment.findMany({
    where: { razorpayPaymentId: { in: paymentIds } },
    select: { razorpayPaymentId: true },
  });
  const subscriptions = await prisma.subscription.findMany({
    where: { razorpayPaymentId: { in: paymentIds } },
    select: { razorpayPaymentId: true },
  });
  const existingIds = new Set([...existing, ...subscriptions].map((e) => e.razorpayPaymentId));

  const orphaned = captured
    .filter((p) => !existingIds.has(p.id))
    .map((p) => ({
      paymentId: p.id,
      orderId: p.order_id,
      amount: p.amount / 100,
      currency: p.currency,
      email: p.email,
      contact: p.contact,
      method: p.method,
      createdAt: new Date(p.created_at * 1000),
      notes: p.notes,
    }));

  res.status(200).json(
    new ApiResponsive(
      200,
      {
        windowDays: parseInt(days, 10),
        totalCaptured: captured.length,
        orphanedCount: orphaned.length,
        orphaned,
      },
      orphaned.length > 0
        ? `Found ${orphaned.length} captured payment(s) with no matching order`
        : "No orphaned payments found in this window"
    )
  );
});

// Get payment settings (public endpoint for checkout page)
export const getPaymentSettings = asyncHandler(async (req, res) => {
  // Get or create payment settings (singleton)
  let paymentSettings = await prisma.paymentSettings.findFirst();

  // If no settings exist, create default ones
  if (!paymentSettings) {
    paymentSettings = await prisma.paymentSettings.create({
      data: {
        cashEnabled: true,
        razorpayEnabled: false,
        codCharge: 0,
      },
    });
  }

  // Check if payment gateway keys are configured
  // For now, we'll check for any active payment gateway settings
  // In a multi-merchant system, we might need to check for the order owner's keys
  // For now, checking if any admin has configured keys

  // Check Razorpay keys
  const razorpaySettings = await prisma.paymentGatewaySetting.findFirst({
    where: {
      gateway: "RAZORPAY",
      isActive: true,
      razorpayKeyId: { not: null },
      razorpayKeySecret: { not: null },
    },
  });

  // Check PhonePe keys
  const phonepeSettings = await prisma.paymentGatewaySetting.findFirst({
    where: {
      gateway: "PHONEPE",
      isActive: true,
      phonepeMerchantId: { not: null },
      phonepeSaltKey: { not: null },
      phonepeSaltIndex: { not: null },
    },
  });

  const razorpayIsUsable = paymentSettings.razorpayEnabled && !!razorpaySettings;
  const phonepeIsUsable = paymentSettings.phonepeEnabled && !!phonepeSettings;

  // Paytm keys
  const paytmSettings = await prisma.paymentGatewaySetting.findFirst({
    where: {
      gateway: "PAYTM",
      isActive: true,
      paytmMerchantId: { not: null },
      paytmMerchantKey: { not: null },
    },
  });
  const paytmIsUsable = paymentSettings.paytmEnabled && !!paytmSettings;

  const stripeSettings = await prisma.paymentGatewaySetting.findFirst({
    where: { gateway: "STRIPE", isActive: true, stripeSecretKey: { not: null } },
  });
  const rateOk = (row) => !!row && ((row.gatewayCurrency || "USD").toUpperCase() === "INR" || Number(row.currencyRate) > 0);
  const stripeIsUsable = paymentSettings.stripeEnabled && !!stripeSettings && rateOk(stripeSettings);
  const paypalSettings = await prisma.paymentGatewaySetting.findFirst({
    where: { gateway: "PAYPAL", isActive: true, paypalClientId: { not: null }, paypalClientSecret: { not: null } },
  });
  const paypalIsUsable = paymentSettings.paypalEnabled && !!paypalSettings && rateOk(paypalSettings);
  const shownCurrency = (row) => ({ currency: (row?.gatewayCurrency || "USD").toUpperCase(), rate: (row?.gatewayCurrency || "USD").toUpperCase() === "INR" ? 1 : Number(row?.currencyRate) || null });

  // The prepaid discount only makes sense as an incentive between two real
  // choices — if COD is off there's nothing to discount "instead of", so we
  // don't expose it at all in that case (checkout then has nothing to apply).
  const prepaidDiscountPercent =
    paymentSettings.cashEnabled && (razorpayIsUsable || paytmIsUsable || phonepeIsUsable || stripeIsUsable || paypalIsUsable)
      ? parseFloat(paymentSettings.prepaidDiscountPercent) || 0
      : 0;

  res.status(200).json(
    new ApiResponsive(
      200,
      {
        cashEnabled: paymentSettings.cashEnabled,
        razorpayEnabled: razorpayIsUsable,
        paytmEnabled: paytmIsUsable,
        phonepeEnabled: phonepeIsUsable,
        stripeEnabled: stripeIsUsable,
        paypalEnabled: paypalIsUsable,
        stripeCharge: stripeIsUsable ? shownCurrency(stripeSettings) : null,
        paypalCharge: paypalIsUsable ? shownCurrency(paypalSettings) : null,
        codCharge: parseFloat(paymentSettings.codCharge) || 0,
        prepaidDiscountPercent,
      },
      "Payment settings fetched successfully"
    )
  );
});

// Get Razorpay Key (from DB for the user)
export const getRazorpayKey = asyncHandler(async (req, res) => {
  const userId = req.user?.id || req.body.userId;

  if (!userId) {
    throw new ApiError(400, "User ID is required");
  }

  const paymentConfig = await getPaymentGatewayConfig(userId, "RAZORPAY");

  res
    .status(200)
    .json(
      new ApiResponsive(
        200,
        { key: paymentConfig.paymentSettings.razorpayKeyId || null },
        "Razorpay key fetched successfully"
      )
    );
});

// Create Razorpay order
export const checkout = asyncHandler(async (req, res) => {
  const {
    currency = "INR",
    couponCode,
    couponId,
    paymentGateway = "RAZORPAY",
  } = req.body;
  const userId = req.user.id;

  try {
    const paymentConfig = await getPaymentGatewayConfig(userId, paymentGateway);

    const gw = paymentGateway.toUpperCase();
    const isPaytm = gw === "PAYTM";
    const isPhonePe = gw === "PHONEPE";
    const isStripe = gw === "STRIPE";
    const isPaypal = gw === "PAYPAL";
    if (!isPaytm && !isPhonePe && !isStripe && !isPaypal && gw !== "RAZORPAY") {
      throw new ApiError(400, "Only RAZORPAY, PAYTM, PHONEPE, STRIPE and PAYPAL are supported for checkout");
    }
    if (isPaytm || isPhonePe || isStripe || isPaypal) {
      const ps = await prisma.paymentSettings.findFirst();
      if (isPaytm && !ps?.paytmEnabled) throw new ApiError(400, "Paytm is not enabled for this store");
      if (isPhonePe && !ps?.phonepeEnabled) throw new ApiError(400, "PhonePe is not enabled for this store");
      if (isStripe && !ps?.stripeEnabled) throw new ApiError(400, "Stripe is not enabled for this store");
      if (isPaypal && !ps?.paypalEnabled) throw new ApiError(400, "PayPal is not enabled for this store");
    }

    // Fetch cart and validate server-side
    const cartItems = await prisma.cartItem.findMany({
      where: { userId },
      include: {
        productVariant: {
          include: {
            product: { include: { categories: true, pricingSlabs: true } },
            pricingSlabs: true,
          },
        },
        bundleCampaign: {
          include: { pricingSlabs: { orderBy: { itemCount: "asc" } } },
        },
      },
    });

    if (!cartItems.length) {
      throw new ApiError(400, "Cart is empty");
    }

    const normalItems = cartItems.filter(
      (item) => item.cartItemType === "NORMAL" || !item.cartItemType
    );
    const bundleItems = cartItems.filter(
      (item) => item.cartItemType === "BUNDLE"
    );
    assertStockForAll(normalItems);

    let subTotal = 0;
    // Slab price + active flash sale: the same unit price the cart shows.
    const unitPrice = await buildUnitPriceFn(normalItems, prisma);

    // Validate and recalculate normal items — must use the same slab-pricing
    // lookup as the cart display and payment-verify path, or a variant with
    // quantity-based bulk pricing configured would be charged a different
    // amount than what the cart/checkout page showed the customer.
    for (const item of normalItems) {
      const product = item.productVariant?.product;
      if (!product) throw new ApiError(400, "A product in your cart no longer exists");
      if (product.isDeleted) throw new ApiError(400, `"${product.name}" has been removed from the store`);
      if (!product.isActive) throw new ApiError(400, `"${product.name}" is currently unavailable`);
      if (item.productVariant.quantity < item.quantity) {
        throw new ApiError(400, `Not enough stock for "${product.name}"`);
      }
      await assertMOQ(item.productVariant.id, product.id, item.quantity, product.name);
      const price = unitPrice(item.productVariant, item.quantity);
      subTotal += price * item.quantity;
    }

    // Validate and recalculate bundle items
    for (const item of bundleItems) {
      const campaign = item.bundleCampaign;
      if (!campaign || campaign.isDeleted) throw new ApiError(400, "A bundle in your cart is no longer available");
      if (!campaign.isActive) throw new ApiError(400, `Bundle "${campaign.title}" is no longer active`);

      const now = new Date();
      if (campaign.startDate && new Date(campaign.startDate) > now) {
        throw new ApiError(400, `Bundle "${campaign.title}" has not started yet`);
      }
      if (campaign.endDate && new Date(campaign.endDate) < now) {
        throw new ApiError(400, `Bundle "${campaign.title}" has expired`);
      }

      const bundleData = item.bundleData || {};
      const selectedProductIds = bundleData.selectedProductIds || [];
      const itemCount = selectedProductIds.length;

      // Check bundle products
      const bundleProducts = await prisma.product.findMany({
        where: { id: { in: selectedProductIds } },
      });
      for (const pid of selectedProductIds) {
        const p = bundleProducts.find((bp) => bp.id === pid);
        if (!p) throw new ApiError(400, "A product in a bundle no longer exists");
        if (p.isDeleted) throw new ApiError(400, `"${p.name}" in a bundle has been removed`);
        if (!p.isActive) throw new ApiError(400, `"${p.name}" in a bundle is unavailable`);
      }

      const matchingSlab = campaign.pricingSlabs.find((s) => s.itemCount === itemCount);
      if (matchingSlab) {
        subTotal += parseFloat(matchingSlab.price);
      } else if (campaign.bundlePrice) {
        subTotal += parseFloat(campaign.bundlePrice);
      } else {
        throw new ApiError(400, `No pricing for ${itemCount} items in bundle "${campaign.title}"`);
      }
    }

    // The discount is always calculated here from the coupon itself, the same
    // way /coupons/verify shows it to the customer.
    const { discountAmount } = await resolveOrderCoupon({
      couponId,
      couponCode,
      normalItems,
      bundleItems,
      unitPrice,
      user: req.user,
      db: prisma,
    });

    // Delivery slot and charge, for the pincode of the address the order goes to
    const deliveryAddress = await prisma.address.findFirst({
      where: { id: String(req.body.shippingAddressId || ""), userId },
    });
    if (!deliveryAddress) throw new ApiError(400, "Please select a delivery address");
    const { charge: shippingCost, fields: delivery } = await resolveOrderDelivery({
      delivery: req.body.delivery,
      pincode: deliveryAddress.postalCode,
    });
    const giftDetails = await readOrderFor({ body: req.body, userId, address: deliveryAddress });

    // Prepaid (online payment) discount — an admin-configured incentive to
    // pay online instead of COD. Only applies when both payment methods are
    // actually enabled; with COD off there's nothing to be "instead of", so
    // no discount is given (it would just be a silent price cut).
    let prepaidDiscount = 0;
    const paymentSettingsRow = await prisma.paymentSettings.findFirst();
    if (
      paymentSettingsRow?.cashEnabled &&
      (isPaytm ? paymentSettingsRow?.paytmEnabled : isPhonePe ? paymentSettingsRow?.phonepeEnabled : isStripe ? paymentSettingsRow?.stripeEnabled : isPaypal ? paymentSettingsRow?.paypalEnabled : paymentSettingsRow?.razorpayEnabled) &&
      paymentSettingsRow?.prepaidDiscountPercent > 0
    ) {
      const pct = Math.min(parseFloat(paymentSettingsRow.prepaidDiscountPercent), 100);
      prepaidDiscount = (subTotal * pct) / 100;
    }

    const finalAmount = Math.max(
      subTotal + shippingCost - discountAmount - prepaidDiscount,
      1
    );

    // Generate receipt
    const shortUserId = userId.slice(-4);
    const timestamp = Date.now().toString().slice(-10);
    const receipt = `rcpt_${timestamp}_${shortUserId}`;

    const notes = {};
    if (couponCode) notes.couponCode = couponCode;
    if (couponId) notes.couponId = couponId;
    if (discountAmount > 0) notes.discountAmount = discountAmount;
    notes.paymentGateway = paymentConfig.paymentSettings.gateway;
    notes.paymentMode = paymentConfig.paymentSettings.mode;
    notes.paymentOwnerId = paymentConfig.paymentSettings.userId;
    notes.shippingCost = shippingCost; // Store so verify can use exact same value
    notes.subTotal = subTotal; // Store recalculated subtotal for reference
    if (prepaidDiscount > 0) notes.prepaidDiscount = prepaidDiscount; // Store so verify applies the same prepaid discount

    // Exactly what this payment is for. Verification builds the order from this
    // list, so changing the cart after paying can't change the order.
    const cartSnapshot = createCartSnapshot(cartItems);

    if (isPaytm) {
      const paytmOrderId = `PTM${Date.now()}${shortUserId}`.replace(/[^A-Za-z0-9]/g, "");
      const callbackUrl = `${(process.env.BASE_URL || "").replace(/\/+$/, "")}/api/payment/paytm-callback`;
      const cfg = paymentConfig.paymentSettings;
      const init = await initiatePaytmTransaction({
        config: cfg,
        orderId: paytmOrderId,
        amount: finalAmount,
        customerId: userId,
        callbackUrl,
      });
      await prisma.paytmTransaction.create({
        data: {
          orderId: paytmOrderId,
          userId,
          amount: finalAmount.toFixed(2),
          mode: cfg.mode,
          paymentOwnerId: cfg.userId,
          context: {
            ...notes,
            shippingAddressId: req.body.shippingAddressId || null,
            billingAddressSameAsShipping: req.body.billingAddressSameAsShipping !== false,
            billingAddress: req.body.billingAddress || null,
            orderNotes: req.body.notes || "",
            cartSnapshot,
            delivery,
            giftDetails,
          },
        },
      });
      return res.status(200).json(
        new ApiResponsive(
          200,
          {
            gateway: "PAYTM",
            orderId: paytmOrderId,
            mid: cfg.merchantId,
            txnToken: init.txnToken,
            paymentUrl: init.paymentUrl,
            serverCalculatedAmount: finalAmount,
            shippingCost,
          },
          "Paytm payment started"
        )
      );
    }

    if (isPhonePe) {
      const phonepeTxnId = `PPE${Date.now()}${shortUserId}`.replace(/[^A-Za-z0-9]/g, "");
      const base = (process.env.BASE_URL || "").replace(/\/+$/, "");
      const cfg = paymentConfig.paymentSettings;
      const init = await initiatePhonePePayment({
        config: { merchantId: cfg.phonepeMerchantId, saltKey: cfg.phonepeSaltKey, saltIndex: cfg.phonepeSaltIndex, mode: cfg.mode },
        transactionId: phonepeTxnId,
        amount: finalAmount,
        customerId: userId,
        redirectUrl: `${base}/api/payment/phonepe-callback`,
        callbackUrl: `${base}/api/payment/phonepe-callback`,
      });
      await prisma.paytmTransaction.create({
        data: {
          gateway: "PHONEPE",
          orderId: phonepeTxnId,
          userId,
          amount: finalAmount.toFixed(2),
          mode: cfg.mode,
          paymentOwnerId: cfg.userId,
          context: {
            ...notes,
            shippingAddressId: req.body.shippingAddressId || null,
            billingAddressSameAsShipping: req.body.billingAddressSameAsShipping !== false,
            billingAddress: req.body.billingAddress || null,
            orderNotes: req.body.notes || "",
            cartSnapshot,
            delivery,
            giftDetails,
          },
        },
      });
      return res.status(200).json(
        new ApiResponsive(
          200,
          { gateway: "PHONEPE", orderId: phonepeTxnId, paymentUrl: init.paymentUrl, serverCalculatedAmount: finalAmount, shippingCost },
          "PhonePe payment started"
        )
      );
    }

    if (isStripe || isPaypal) {
      const cfg = paymentConfig.paymentSettings;
      const ourId = `${isStripe ? "STR" : "PPL"}${Date.now()}${shortUserId}`.replace(/[^A-Za-z0-9]/g, "");
      const clientUrl = (process.env.CLIENT_URL || process.env.FRONTEND_URL || "").replace(/\/+$/, "");
      const back = (status) => `${clientUrl}/checkout/paytm-return?gateway=${gw}&orderId=${ourId}&status=${status}`;
      const buyer = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      const init = isStripe
        ? await stripeCreateSession({ config: cfg, ourId, amountInr: finalAmount, customerEmail: buyer?.email, successUrl: back("success"), cancelUrl: back("failed"), description: "Order payment" })
        : await paypalCreateOrder({ config: cfg, ourId, amountInr: finalAmount, returnUrl: back("success"), cancelUrl: back("failed"), brand: process.env.BRAND_NAME || process.env.SITE_NAME || "Store", description: "Order payment" });
      await prisma.paytmTransaction.create({
        data: {
          gateway: gw,
          orderId: ourId,
          userId,
          amount: finalAmount.toFixed(2),
          mode: cfg.mode,
          paymentOwnerId: cfg.userId,
          context: {
            ...notes,
            gatewayRef: isStripe ? init.sessionId : init.paypalOrderId,
            chargedValue: init.chargedValue,
            chargedCurrency: init.chargedCurrency,
            shippingAddressId: req.body.shippingAddressId || null,
            billingAddressSameAsShipping: req.body.billingAddressSameAsShipping !== false,
            billingAddress: req.body.billingAddress || null,
            orderNotes: req.body.notes || "",
            cartSnapshot,
            delivery,
            giftDetails,
          },
        },
      });
      return res.status(200).json(
        new ApiResponsive(
          200,
          { gateway: gw, orderId: ourId, paymentUrl: init.paymentUrl, serverCalculatedAmount: finalAmount, shippingCost },
          `${isStripe ? "Stripe" : "PayPal"} payment started`
        )
      );
    }

    const amountInPaise = Math.round(parseFloat(finalAmount.toFixed(2)) * 100);

    const options = {
      amount: amountInPaise,
      currency,
      receipt,
      notes: Object.keys(notes).length > 0 ? notes : undefined,
    };

    const order = await paymentConfig.razorpayInstance.orders.create(options);

    if (!order) {
      throw new ApiError(500, "Error creating Razorpay order");
    }

    await prisma.paytmTransaction.create({
      data: {
        gateway: "RAZORPAY",
        orderId: order.id,
        userId,
        amount: finalAmount.toFixed(2),
        mode: paymentConfig.paymentSettings.mode,
        paymentOwnerId: paymentConfig.paymentSettings.userId,
        context: { cartSnapshot, delivery, giftDetails, shippingAddressId: deliveryAddress.id },
        nextCheckAt: firstCheck(), // in case the page closes before it can tell us (utils/paymentRecovery.js)
      },
    });

    const responseData = {
      ...order,
      serverCalculatedAmount: finalAmount,
      shippingCost,
      couponData: Object.keys(notes).length > 0 ? notes : null,
    };

    res
      .status(200)
      .json(new ApiResponsive(200, responseData, "Order created successfully"));
  } catch (error) {
    console.error("Razorpay order creation error:", error);

    let errorMessage = "Error creating Razorpay order";
    let errorDetails = [];

    if (error.error && error.error.description) {
      errorMessage = error.error.description;
    } else if (error.message) {
      errorMessage = error.message;
    }

    throw new ApiError(error instanceof ApiError ? error.statusCode : 500, errorMessage, errorDetails);
  }
});

// If this payment already produced an order, answer with that order (verify can be called twice:
// double click, refresh on the return page, a retry after a slow network...). Never creates a 2nd order.
async function alreadyProcessedResponse(res, razorpayOrderId) {
  if (!razorpayOrderId) return false;
  const pay = await prisma.razorpayPayment.findFirst({ where: { razorpayOrderId: String(razorpayOrderId) }, include: { order: true } });
  if (!pay?.order) return false;
  res.status(200).json(
    new ApiResponsive(
      200,
      { orderId: pay.order.id, orderNumber: pay.order.orderNumber, paymentId: pay.id, finalAmount: parseFloat(pay.order.total), alreadyProcessed: true },
      "This payment was already verified. Your order exists."
    )
  );
  return true;
}

// A verified payment arrived but the cart is already gone because the customer's earlier payment
// already became an order (they paid twice). Send the extra money straight back.
async function refundDuplicatePayment({ gateway, paymentConfig, paymentId, orderRef, paytmTxn, userId }) {
  try {
    if (gateway === "PAYTM" && paytmTxn) {
      const r = await initiatePaytmRefund({
        config: paymentConfig.paymentSettings,
        orderId: paytmTxn.orderId,
        txnId: paymentId,
        refId: `DUP${Date.now()}`,
        amount: parseFloat(paytmTxn.amount),
      });
      return r.accepted;
    }
    if (gateway === "PHONEPE" && paytmTxn) {
      const c = paymentConfig.paymentSettings;
      const base = (process.env.BASE_URL || "").replace(/\/+$/, "");
      const r = await initiatePhonePeRefund({
        config: { merchantId: c.phonepeMerchantId, saltKey: c.phonepeSaltKey, saltIndex: c.phonepeSaltIndex, mode: c.mode },
        originalTransactionId: paytmTxn.orderId,
        refundTransactionId: `DUP${Date.now()}`,
        customerId: userId,
        amount: parseFloat(paytmTxn.amount),
        callbackUrl: `${base}/api/payment/phonepe-callback`,
      });
      return r.accepted;
    }
    if ((gateway === "STRIPE" || gateway === "PAYPAL") && paytmTxn) {
      const c = paymentConfig.paymentSettings;
      const amountInr = parseFloat(paytmTxn.amount);
      const charged = paytmTxn.context?.chargedCurrency ? { currency: paytmTxn.context.chargedCurrency, value: Number(paytmTxn.context.chargedValue) } : undefined;
      const r = gateway === "STRIPE"
        ? await stripeRefund({ config: c, paymentIntentId: paymentId, amountInr, charged, key: `dup_${paytmTxn.orderId}` })
        : await paypalRefund({ config: c, captureId: paymentId, amountInr, charged, key: `dup_${paytmTxn.orderId}` });
      return r.accepted;
    }
    // Razorpay
    const details = await paymentConfig.razorpayInstance.payments.fetch(paymentId);
    await paymentConfig.razorpayInstance.payments.refund(paymentId, {
      amount: details.amount,
      notes: { reason: "Duplicate payment: order already placed", orderRef: String(orderRef || "") },
    });
    return true;
  } catch (e) {
    console.error("[Payment] duplicate-payment refund failed:", e?.message || e);
    return false;
  }
}

// Product details needed to turn paid items into an order
const PAID_ITEM_INCLUDE = {
  productVariant: {
    include: {
      product: {
        include: {
          images: {
            where: { isPrimary: true },
            take: 1,
          },
          pricingSlabs: {
            orderBy: { minQty: 'desc' }
          },
          categories: true,
        },
      },
      attributes: {
        include: {
          attributeValue: {
            include: {
              attribute: true,
            },
          },
        },
      },
      pricingSlabs: {
        orderBy: { minQty: 'desc' }
      }
    },
  },
  bundleCampaign: {
    include: {
      pricingSlabs: {
        orderBy: { itemCount: 'asc' }
      }
    },
  },
};

// Verify payment and create order
export const paymentVerification = asyncHandler(async (req, res) => {
  // ---- Paytm: confirm with Paytm itself, then continue with the shared order-creation code below
  let paytmTxn = null;
  let paytmStatus = null;
  const redirectGateway = String(req.body.paymentGateway || "").toUpperCase();
  if (["PAYTM", "PHONEPE", "STRIPE", "PAYPAL"].includes(redirectGateway)) {
    const gwName = { PHONEPE: "PhonePe", STRIPE: "Stripe", PAYPAL: "PayPal" }[redirectGateway] || "Paytm";
    const paytmOrderId = req.body.paytmOrderId;
    if (!paytmOrderId) throw new ApiError(400, `Missing ${gwName} order id`);
    paytmTxn = await prisma.paytmTransaction.findUnique({ where: { orderId: String(paytmOrderId) } });
    if (!paytmTxn || paytmTxn.userId !== req.user.id || paytmTxn.gateway !== redirectGateway) throw new ApiError(404, `${gwName} payment not found`);
    if (paytmTxn.status === "USED") {
      if (await alreadyProcessedResponse(res, paytmTxn.orderId)) return;
      throw new ApiError(400, "Payment already processed");
    }

    const gwCfg = (await getPaymentGatewayConfig(paytmTxn.paymentOwnerId || req.user.id, redirectGateway)).paymentSettings;
    if (redirectGateway === "PHONEPE") {
      const st = await getPhonePeStatus({
        config: { merchantId: gwCfg.phonepeMerchantId, saltKey: gwCfg.phonepeSaltKey, saltIndex: gwCfg.phonepeSaltIndex, mode: gwCfg.mode },
        transactionId: paytmTxn.orderId,
      });
      paytmStatus = { ...st, mappedMethod: mapPhonePeMethod(st.paymentMode) };
    } else if (redirectGateway === "STRIPE" || redirectGateway === "PAYPAL") {
      const tctx = paytmTxn.context || {};
      const args = { config: gwCfg, expectedValue: tctx.chargedValue, expectedCurrency: tctx.chargedCurrency, amountInr: parseFloat(paytmTxn.amount) };
      if (redirectGateway === "STRIPE") {
        const st = await stripeGetStatus({ ...args, sessionId: tctx.gatewayRef });
        paytmStatus = { ...st, mappedMethod: mapStripeMethod(st.paymentMode) };
      } else {
        const st = await paypalGetStatus({ ...args, paypalOrderId: tctx.gatewayRef });
        paytmStatus = { ...st, mappedMethod: "WALLET" };
      }
    } else {
      paytmStatus = await getPaytmTransactionStatus({ config: gwCfg, orderId: paytmTxn.orderId });
      paytmStatus.mappedMethod = mapPaytmMethod(paytmStatus.paymentMode);
    }
    if (!paytmStatus.success) {
      await prisma.paytmTransaction.update({
        where: { id: paytmTxn.id },
        data: { status: paytmStatus.pending ? "INITIATED" : "FAILED", gatewayResponse: paytmStatus.raw },
      });
      throw new ApiError(400, paytmStatus.pending ? `Your ${gwName} payment is still pending. Please wait a moment and check your orders.` : `${gwName} payment was not completed. ${paytmStatus.message}`);
    }
    if (paytmStatus.amount === null || Math.abs(paytmStatus.amount - parseFloat(paytmTxn.amount)) > 0.01) {
      throw new ApiError(400, `${gwName} amount does not match the order amount`);
    }
    const ctx = paytmTxn.context || {};
    req.body.razorpay_order_id = paytmTxn.orderId;
    req.body.razorpay_payment_id = paytmStatus.txnId || paytmTxn.orderId;
    req.body.razorpay_signature = `${redirectGateway}_VERIFIED`;
    req.body.shippingAddressId = ctx.shippingAddressId;
    req.body.billingAddressSameAsShipping = ctx.billingAddressSameAsShipping !== false;
    req.body.billingAddress = ctx.billingAddress || undefined;
    req.body.notes = ctx.orderNotes || "";
    req.body.paymentGateway = redirectGateway;
  }

  // Extract parameters with fallbacks for both snake_case and camelCase formats
  const razorpay_order_id =
    req.body.razorpay_order_id || req.body.razorpayOrderId;
  const razorpay_payment_id =
    req.body.razorpay_payment_id || req.body.razorpayPaymentId;
  const razorpay_signature =
    req.body.razorpay_signature || req.body.razorpaySignature;
  const { billingAddressSameAsShipping = true, billingAddress, notes } = req.body;
  let { shippingAddressId } = req.body;

  // Validation
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new ApiError(400, "Missing payment details");
  }

  if (!shippingAddressId) {
    throw new ApiError(400, "Shipping address is required");
  }


  const userId = req.user.id;
  let paymentConfig;
  let paymentGateway = "RAZORPAY";
  let paymentMode = "TEST";
  let paymentOwnerId = userId;

  try {
    // Try to get payment gateway from request body or default to RAZORPAY
    paymentGateway = req.body.paymentGateway || "RAZORPAY";
    paymentConfig = await getPaymentGatewayConfig(userId, paymentGateway);
    paymentMode = paymentConfig.paymentSettings.mode;
    paymentOwnerId = paymentConfig.paymentSettings.userId;
  } catch (error) {
    throw new ApiError(400, error.message || "Payment gateway not configured");
  }

  // Verify signature using DB key (Paytm was already verified against Paytm's servers above)
  if (!paytmTxn) {
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", paymentConfig.paymentSettings.razorpayKeySecret)
      .update(body.toString())
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      throw new ApiError(400, "Invalid payment signature");
    }
  }

  try {
    // Check if payment already processed
    const existingPayment = await prisma.razorpayPayment.findUnique({
      where: { razorpayPaymentId: razorpay_payment_id },
    });

    if (existingPayment) {
      if (await alreadyProcessedResponse(res, existingPayment.razorpayOrderId)) return;
      throw new ApiError(400, "Payment already processed");
    }

    // Check for cancelled orders with this Razorpay order ID
    const cancelledOrder = await prisma.razorpayPayment.findFirst({
      where: {
        razorpayOrderId: razorpay_order_id,
        order: {
          status: "CANCELLED",
        },
      },
      include: {
        order: true,
      },
    });

    if (cancelledOrder) {
      console.log(
        `Detected payment for previously cancelled order: ${cancelledOrder.order.orderNumber}`
      );
      throw new ApiError(
        400,
        "This order was previously cancelled. Please start a new checkout process."
      );
    }

    if (!razorpay_signature) {
      throw new ApiError(400, "Razorpay signature is missing");
    }

    // Items this payment was for (saved at checkout). Payments started before
    // this was added have no saved list, so they still use the cart.
    const userId = req.user.id;
    const checkoutRecord =
      paytmTxn || (await prisma.paytmTransaction.findUnique({ where: { orderId: String(razorpay_order_id) } }));
    if (checkoutRecord && checkoutRecord.userId !== userId) {
      throw new ApiError(403, "This payment belongs to another account");
    }
    const cartSnapshot = checkoutRecord?.context?.cartSnapshot;
    // Delivery slot and address were checked before the customer paid, so use exactly those.
    // A slot that filled up in the meantime does not block an order that is already paid.
    const delivery = checkoutRecord?.context?.delivery || {};
    const giftDetails = checkoutRecord?.context?.giftDetails || {};
    if (checkoutRecord?.context?.shippingAddressId) shippingAddressId = checkoutRecord.context.shippingAddressId;

    if (cartSnapshot) {
      // Items gone from the cart because of an order placed after this checkout started: they paid twice.
      const [laterOrder, stillInCart] = await Promise.all([
        prisma.order.findFirst({
          where: { userId, createdAt: { gte: checkoutRecord.createdAt }, status: { not: "CANCELLED" } },
          select: { id: true },
        }),
        prisma.cartItem.count({ where: { userId, id: { in: cartSnapshot.map((item) => item.id) } } }),
      ]);
      if (laterOrder && stillInCart < cartSnapshot.length) throw new ApiError(400, "No items in cart");
    }

    const cartItems = cartSnapshot
      ? await loadSnapshotItems(cartSnapshot, prisma, PAID_ITEM_INCLUDE)
      : await prisma.cartItem.findMany({ where: { userId }, include: PAID_ITEM_INCLUDE });

    // Separate normal and bundle items
    const normalCartItems = cartItems.filter(
      (item) => item.cartItemType === "NORMAL" || !item.cartItemType
    );
    const bundleCartItems = cartItems.filter(
      (item) => item.cartItemType === "BUNDLE"
    );

    if (!cartItems.length) {
      throw new ApiError(400, "No items in cart");
    }

    // Check if user has an active coupon
    const userCoupon = await prisma.userCoupon.findFirst({
      where: {
        userId,
        isActive: true,
      },
      include: {
        coupon: { include: { categories: true, products: true, brands: true } },
      },
    });

    // Verify shipping address
    const shippingAddress = await prisma.address.findFirst({
      where: {
        id: shippingAddressId,
        userId,
      },
    });

    if (!shippingAddress) {
      throw new ApiError(404, "Shipping address not found");
    }

    // Calculate order totals
    let subTotal = 0;
    let tax = 0; // Tax is now set to 0
    let shippingCost = 0;
    let discount = 0;
    let couponCode = null;
    let couponId = null;

    // Slab price + active flash sale (same logic as the cart and the gateway order amount).
    const unitPrice = await buildUnitPriceFn(normalCartItems, prisma);

    // Check inventory and calculate totals
    for (const item of normalCartItems) {
      const variant = item.productVariant;
      await assertMOQ(variant.id, variant.product.id, item.quantity, variant.product.name);
      const price = unitPrice(variant, item.quantity);
      const itemTotal = price * item.quantity;
      subTotal += itemTotal;

      // Check stock availability
      if (variant.quantity < item.quantity) {
        throw new ApiError(400, `Not enough stock for ${variant.product.name}`);
      }
    }

    // Process bundle items - recalculate price server-side
    const processedBundles = [];
    for (const item of bundleCartItems) {
      const bundleData = item.bundleData || {};
      const campaign = item.bundleCampaign;

      if (!campaign || !campaign.isActive) {
        throw new ApiError(400, `Bundle campaign is not active`);
      }

      const selectedProductIds = bundleData.selectedProductIds || [];
      const itemCount = selectedProductIds.length;

      // Find matching slab
      const matchingSlab = campaign.pricingSlabs.find(
        (s) => s.itemCount === itemCount
      );

      let bundlePrice;
      if (matchingSlab) {
        bundlePrice = parseFloat(matchingSlab.price);
      } else if (campaign.bundlePrice) {
        bundlePrice = parseFloat(campaign.bundlePrice);
      } else {
        throw new ApiError(400, `No pricing configured for ${itemCount} items in bundle`);
      }

      // Calculate actual price from products
      const products = await prisma.product.findMany({
        where: { id: { in: selectedProductIds } },
        include: {
          variants: { take: 1, select: { price: true, salePrice: true, id: true, quantity: true } },
        },
      });

      let actualPrice = 0;
      for (const product of products) {
        const variant = product.variants[0];
        if (variant) {
          actualPrice += parseFloat(variant.salePrice || variant.price);
        }
      }

      subTotal += bundlePrice;
      processedBundles.push({
        item,
        campaign,
        selectedProductIds,
        bundlePrice,
        actualPrice,
        savings: actualPrice - bundlePrice,
        products,
      });
    }

    // Apply coupon discount if available — uses the same item-matched
    // calculation as /coupons/verify so the amount charged always matches
    // what checkout displayed to the customer.
    if (userCoupon && userCoupon.coupon) {
      couponCode = userCoupon.coupon.code;
      couponId = userCoupon.coupon.id;

      const discountInput = [
        ...cartItemsToDiscountInput(normalCartItems, unitPrice),
        ...bundleCartItems.map((item) => ({
          productId: null,
          brandId: null,
          categoryIds: [],
          price:
            item.bundleData?.bundlePrice ??
            item.bundleCampaign?.bundlePrice ??
            0,
          quantity: 1,
        })),
      ];

      const result = calculateCouponDiscount(userCoupon.coupon, discountInput);
      if (result.hasTargets && result.matchedItemCount === 0) {
        throw new ApiError(400, "This coupon does not apply to the products in your cart");
      }
      discount = result.discountAmount;

      // After successful order, deactivate the coupon for this user
      // We'll do this in the transaction to ensure it only happens if order is created
    }
    // If no userCoupon but we have coupon info stored in the Razorpay order, use that
    else {
      try {
        // Paytm: everything checkout decided was stored with the transaction
        if (paytmTxn) {
          const ctx = paytmTxn.context || {};
          if (ctx.couponCode) couponCode = ctx.couponCode;
          if (ctx.couponId) couponId = ctx.couponId;
          if (ctx.discountAmount) discount = parseFloat(ctx.discountAmount);
          paymentGateway = paytmTxn.gateway;
          paymentMode = paytmTxn.mode;
          paymentOwnerId = paytmTxn.paymentOwnerId || paymentOwnerId;
        }
        // Razorpay: checkout stored the coupon and discount in the order notes.
        // Coupon details sent by the browser are ignored on purpose.
        else {
          // Fetch the Razorpay order to get notes using DB keys
          const razorpayOrderDetails = await paymentConfig.razorpayInstance.orders.fetch(
            razorpay_order_id
          );

          if (razorpayOrderDetails.notes) {
            // Get coupon information from notes
            if (razorpayOrderDetails.notes.couponCode) {
              couponCode = razorpayOrderDetails.notes.couponCode;
            }

            if (razorpayOrderDetails.notes.couponId) {
              couponId = razorpayOrderDetails.notes.couponId;
            }

            if (razorpayOrderDetails.notes.discountAmount) {
              discount = parseFloat(razorpayOrderDetails.notes.discountAmount);
            }

            // Get payment gateway info from notes
            if (razorpayOrderDetails.notes.paymentGateway) {
              paymentGateway = razorpayOrderDetails.notes.paymentGateway;
            }
            if (razorpayOrderDetails.notes.paymentMode) {
              paymentMode = razorpayOrderDetails.notes.paymentMode;
            }
            if (razorpayOrderDetails.notes.paymentOwnerId) {
              paymentOwnerId = razorpayOrderDetails.notes.paymentOwnerId;
            }

            // Read shippingCost from notes if stored — this ensures we use the
            // exact shipping amount that was charged to the customer
            if (razorpayOrderDetails.notes.shippingCost !== undefined) {
              shippingCost = parseFloat(razorpayOrderDetails.notes.shippingCost || 0);
              console.log(`[Payment Verify] Using shippingCost from Razorpay notes: ₹${shippingCost}`);
            }

            // Fold the prepaid (online-payment) discount into the same
            // `discount` total that gets subtracted below — this function only
            // ever runs for the Razorpay/prepaid path, so it's always eligible
            // once checkout() decided to grant it.
          }
        }

        // If we have couponId but no couponCode or vice versa, try to get the missing information
        if (couponId && !couponCode) {
          const coupon = await prisma.coupon.findUnique({
            where: { id: couponId },
          });
          if (coupon) {
            couponCode = coupon.code;
          }
        } else if (couponCode && !couponId) {
          const coupon = await prisma.coupon.findUnique({
            where: { code: couponCode },
          });
          if (coupon) {
            couponId = coupon.id;
          }
        }
      } catch (err) {
        console.log("Error processing coupon information:", err);
        // Continue with the process, just without coupon info
      }
    }

    // The shipping and prepaid (online-payment) discount that were actually charged live in what
    // checkout stored (Razorpay order notes / Paytm transaction). This applies on EVERY path,
    // with or without a coupon, so the order total matches what the customer paid.
    try {
      let charged = null;
      if (paytmTxn) charged = paytmTxn.context;
      else charged = (await paymentConfig.razorpayInstance.orders.fetch(razorpay_order_id))?.notes;
      if (charged?.shippingCost !== undefined) shippingCost = parseFloat(charged.shippingCost || 0);
      if (charged?.prepaidDiscount !== undefined) discount += parseFloat(charged.prepaidDiscount || 0);
    } catch (chargedErr) {
      console.log("[Payment Verify] could not read charged amounts:", chargedErr?.message);
    }

    // Tax is 0% now
    tax = 0;

    // Generate order number
    const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // Use payment gateway info from above (already set)

    // Get Razorpay payment details using DB keys
    const razorpayPaymentDetails = paytmStatus
      ? { ...paytmStatus.raw, amount: Math.round(paytmStatus.amount * 100), method: paytmStatus.paymentMode }
      : await paymentConfig.razorpayInstance.payments.fetch(razorpay_payment_id);
    const paymentMethod = paytmStatus
      ? paytmStatus.mappedMethod
      : mapRazorpayMethod(razorpayPaymentDetails.method);

    // ── RECONCILE: Trust Razorpay captured amount as source of truth ──────────
    // If our recalculated total doesn't match what Razorpay actually captured,
    // adjust shippingCost so the DB order total exactly equals what was charged.
    const razorpayAmountINR = parseFloat((razorpayPaymentDetails.amount / 100).toFixed(2));
    const ourCalculatedTotal = parseFloat((subTotal + shippingCost - discount).toFixed(2));
    if (Math.abs(razorpayAmountINR - ourCalculatedTotal) > 0.5) {
      // Razorpay captured a different amount — adjust shipping to match
      const impliedShipping = Math.max(0, parseFloat((razorpayAmountINR - subTotal + discount).toFixed(2)));
      console.warn(`[Payment Verify] Shipping mismatch: calculated=₹${ourCalculatedTotal}, Razorpay captured=₹${razorpayAmountINR}. Adjusting shippingCost ${shippingCost} → ${impliedShipping}`);
      shippingCost = impliedShipping;
    }
    // ─────────────────────────────────────────────────────────────────────────

    // Create order and process payment in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create the order
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          subTotal: subTotal.toFixed(2),
          tax: tax.toFixed(2),
          shippingCost: shippingCost.toFixed(2),
          discount,
          paymentGateway,
          paymentMode,
          paymentOwnerId,
          total: (subTotal + shippingCost - discount).toFixed(2),
          shippingAddressId,
          billingAddressSameAsShipping,
          billingAddress: !billingAddressSameAsShipping
            ? billingAddress
            : undefined,
          notes,
          ...delivery,
          ...giftDetails,
          status: "PAID",
          paymentMethod: ["PHONEPE", "PAYTM", "STRIPE", "PAYPAL"].includes(paymentGateway) ? paymentGateway : "RAZORPAY",
          couponCode,
          couponId: couponId,
        },
      });

      // If a coupon was used, mark it as inactive for this user
      if (userCoupon && userCoupon.coupon) {
        await tx.userCoupon.update({
          where: {
            id: userCoupon.id,
          },
          data: {
            isActive: false,
          },
        });
      }

      // Count the use, so the coupon's usage limit works
      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      // 2. Create the Razorpay payment record
      const payment = await tx.razorpayPayment.create({
        data: {
          orderId: order.id,
          amount: (subTotal + tax + shippingCost - discount).toFixed(2),
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          status: "CAPTURED",
          paymentMethod,
          notes: razorpayPaymentDetails,
        },
      });

      // Note: Partner commissions will be created automatically when order status is updated to DELIVERED
      // This ensures partners only get paid after successful delivery, not just on payment

      // 3. Create order items and update inventory
      const orderItems = [];
      for (const item of normalCartItems) {
        const variant = item.productVariant;
        // Reuse the same helper from above
        let price = calculateSlabPrice(variant, item.quantity);
        let flashSaleInfo = null;

        // Check for active flash sale for this product
        const now = new Date();
        const flashSaleProduct = await tx.flashSaleProduct.findFirst({
          where: {
            productId: variant.product.id,
            flashSale: {
              isActive: true,
              startTime: { lte: now },
              endTime: { gte: now },
            },
          },
          include: {
            flashSale: {
              select: {
                id: true,
                name: true,
                discountPercentage: true,
              },
            },
          },
        });

        // Apply flash sale discount if applicable
        if (flashSaleProduct) {
          const priceBeforeFlashSale = price;
          const discountAmount = (price * flashSaleProduct.flashSale.discountPercentage) / 100;
          price = Math.round((price - discountAmount) * 100) / 100;
          flashSaleInfo = {
            flashSaleId: flashSaleProduct.flashSale.id,
            flashSaleName: flashSaleProduct.flashSale.name,
            flashSaleDiscount: flashSaleProduct.flashSale.discountPercentage,
            originalPrice: priceBeforeFlashSale,
          };

          // Increment sold count for the flash sale
          await tx.flashSale.update({
            where: { id: flashSaleProduct.flashSale.id },
            data: { soldCount: { increment: item.quantity } },
          });
        }

        const subtotal = price * item.quantity;

        // Create immutable product snapshot
        const primaryImage = variant.images?.find(img => img.isPrimary) || variant.images?.[0];
        const productSnapshot = {
          name: variant.product.name,
          slug: variant.product.slug,
          image: primaryImage ? getFileUrl(primaryImage.url) : (variant.product.image ? getFileUrl(variant.product.image) : null),
          sku: variant.sku,
          brand: variant.product.brand ? { id: variant.product.brand.id, name: variant.product.brand.name } : null,
          categories: (variant.product.categories || []).map(pc => ({ id: pc.categoryId, name: pc.category?.name })),
          variantAttributes: variant.attributes?.map(a => ({
            name: a.attributeValue?.attribute?.name,
            value: a.attributeValue?.value,
          })) || [],
          originalPrice: parseFloat(variant.price),
          salePrice: variant.salePrice ? parseFloat(variant.salePrice) : null,
          paidPrice: price,
          ...(item.personalisation && { personalisation: item.personalisation }),
        };

        // Create order item
        const orderItem = await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: variant.product.id,
            variantId: variant.id,
            price,
            quantity: item.quantity,
            subtotal,
            productSnapshot,
            ...(flashSaleInfo || {}),
          },
        });
        orderItems.push(orderItem);

        // Update inventory
        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            quantity: {
              decrement: item.quantity,
            },
          },
        });

        // Log inventory change
        await tx.inventoryLog.create({
          data: {
            variantId: variant.id,
            quantityChange: -item.quantity,
            reason: "sale",
            referenceId: order.id,
            previousQuantity: variant.quantity,
            newQuantity: variant.quantity - item.quantity,
            createdBy: userId,
          },
        });
      }

      // 3b. Process bundle items
      for (const bundle of processedBundles) {
        const { item, campaign, selectedProductIds, bundlePrice, actualPrice, savings, products } = bundle;

        // Create OrderBundle record
        await tx.orderBundle.create({
          data: {
            orderId: order.id,
            bundleCampaignId: campaign.id,
            bundleName: campaign.title,
            bundlePrice,
            actualPrice,
            savings,
            selectedProducts: selectedProductIds.map((pid) => {
              const product = products.find((p) => p.id === pid);
              const variant = product?.variants[0];
              return {
                productId: pid,
                variantId: variant?.id,
                name: product?.name,
                price: parseFloat(variant?.salePrice || variant?.price || 0),
              };
            }),
          },
        });

        // Create individual OrderItems for each selected product and decrement inventory.
        // Each item gets its share of the bundle price (not its full price), so the items
        // add up to what the customer paid and product revenue reports stay correct.
        const bundleProducts = products.filter((p) => p.variants[0]);
        const normalPrices = bundleProducts.map((p) => parseFloat(p.variants[0].salePrice || p.variants[0].price));
        const bundleShares = splitBundlePrice(bundlePrice, normalPrices);
        for (const [idx, product] of bundleProducts.entries()) {
          const variant = product.variants[0];

          const productPrice = bundleShares[idx];

          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: product.id,
              variantId: variant.id,
              price: productPrice,
              quantity: 1,
              subtotal: productPrice,
              originalPrice: normalPrices[idx],
            },
          });

          // Decrement inventory
          await tx.productVariant.update({
            where: { id: variant.id },
            data: { quantity: { decrement: 1 } },
          });

          // Log inventory change
          await tx.inventoryLog.create({
            data: {
              variantId: variant.id,
              quantityChange: -1,
              reason: "bundle_sale",
              referenceId: order.id,
              previousQuantity: variant.quantity,
              newQuantity: variant.quantity - 1,
              createdBy: userId,
            },
          });
        }
      }

      // 4. Take the paid items out of the cart. Anything added since checkout stays.
      if (cartSnapshot) await removeSnapshotFromCart(cartSnapshot, userId, tx);
      else await tx.cartItem.deleteMany({ where: { userId } });

      return { order, payment, orderItems };
    });

    if (checkoutRecord && !paytmTxn) {
      await prisma.paytmTransaction.update({ where: { id: checkoutRecord.id }, data: { status: "USED", nextCheckAt: null } }).catch((e) => console.error("Checkout record update failed:", e.message));
    }
    if (paytmTxn) {
      await prisma.paytmTransaction.update({ where: { id: paytmTxn.id }, data: { status: "USED", txnId: paytmStatus?.txnId || null, gatewayResponse: paytmStatus?.raw || undefined } });
    }

    // Process referral reward (outside transaction to avoid blocking)
    processReferralReward(result.order.id, userId).catch((err) => {
      console.error("Referral reward processing error:", err);
    });

    // Process shipping with whichever courier is configured as default
    // (outside transaction, non-blocking). Creates the order/shipment and
    // assigns AWB/waybill if enabled.
    dispatchOrderForShipping(result.order.id).catch((err) => {
      console.error("Shipping order processing error:", err);
      // Non-critical - admin can manually sync later
    });

    // Send order confirmation email
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (user && user.email) {
        const orderItems = await prisma.orderItem.findMany({
          where: { orderId: result.order.id },
          include: {
            product: true,
            variant: {
              include: {
                attributes: {
                  include: {
                    attributeValue: {
                      include: {
                        attribute: true
                      }
                    }
                  }
                },
                images: true
              },
            },
          },
        });

        // Format items for email
        const emailItems = orderItems.map((item) => ({
          name: item.product.name,
          variant: item.variant.attributes.map(attr =>
            `${attr.attributeValue.attribute.name}: ${attr.attributeValue.value}`
          ).join(", ") + (item.flashSaleName ? ` ⚡ ${item.flashSaleName} (-${item.flashSaleDiscount}%)` : "") + personalisationHtml(item),
          quantity: item.quantity,
          price: parseFloat(item.price).toFixed(2),
          originalPrice: item.originalPrice ? parseFloat(item.originalPrice).toFixed(2) : null,
        }));

        // Send email
        await notifyCustomer({ event: "ORDER_CONFIRMED", vars: { name: user.name || "Customer", order_number: result.order.orderNumber, amount: parseFloat(result.order.total).toFixed(2) },
          email: user.email,
          subject: `We have received your order - #${result.order.orderNumber}`,
          html: getOrderConfirmationTemplate({
            userName: user.name || "Valued Customer",
            orderNumber: result.order.orderNumber,
            orderDate: result.order.createdAt,
            paymentMethod: result.payment.paymentMethod || "Online",
            items: emailItems,
            subtotal: parseFloat(result.order.subTotal).toFixed(2),
            shipping: parseFloat(result.order.shippingCost || 0).toFixed(2),
            tax: parseFloat(result.order.tax || 0).toFixed(2),
            discount: parseFloat(result.order.discount || 0).toFixed(2),
            couponCode: result.order.couponCode || "",
            total: parseFloat(result.order.total).toFixed(2),
            shippingAddress: shippingAddress,
            delivery: describeDelivery(result.order),
            order: result.order,
          }),
        });

        // Send admin notification email
        try {
          const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
          if (adminEmail) {
            await sendEmail({
              email: adminEmail,
              subject: `🔔 New Order #${result.order.orderNumber} - ₹${parseFloat(result.order.total).toFixed(2)}`,
              html: getAdminNewOrderTemplate({
                orderNumber: result.order.orderNumber,
                customerName: user.name || "Guest",
                customerEmail: user.email,
                customerPhone: user.phone || "",
                orderDate: result.order.createdAt,
                paymentMethod: result.payment.paymentMethod || "Online",
                total: parseFloat(result.order.total).toFixed(2),
                items: emailItems,
                shippingAddress: shippingAddress,
            delivery: describeDelivery(result.order),
            order: result.order,
              }),
            });
            console.log(`Admin notification email sent for order ${result.order.orderNumber}`);
          }
        } catch (adminEmailError) {
          console.error("Admin notification email error:", adminEmailError);
        }
      }
    } catch (emailError) {
      console.error("Order confirmation email error:", emailError);
      // Don't throw error, continue with response
    }

    queueQuickBooksSync(result.order.id);

    // Return success response
    return res.status(200).json(
      new ApiResponsive(
        200,
        {
          orderId: result.order.id,
          orderNumber: result.order.orderNumber,
          paymentId: result.payment.id,
          finalAmount: parseFloat(result.order.total),
        },
        "Payment verified and order created successfully"
      )
    );
  } catch (error) {
    console.error("Payment Verification Error:", error);

    // utils/paymentRecovery.js made this order at the same moment (and maybe took the last one in stock)
    if (!paytmTxn) {
      const made = await prisma.razorpayPayment.findUnique({ where: { razorpayPaymentId: razorpay_payment_id } }).catch(() => null);
      if (made && (await alreadyProcessedResponse(res, made.razorpayOrderId))) return;
    }
    // Called by paymentRecovery.js: it retries or tells the shop itself, and never refunds
    if (req.recovery) throw error;

    // Two verify calls raced and the other one already made the order -> just return that order.
    if (error.code === "P2002") {
      try {
        if (await alreadyProcessedResponse(res, razorpay_order_id)) return;
      } catch (lookupErr) {
        console.error("Idempotent lookup failed:", lookupErr?.message);
      }
    }

    // Paid twice: the first payment already became an order and emptied the cart. Refund this one.
    let autoRefunded = false;
    if (error.message === "No items in cart" && paymentConfig) {
      // The same payment confirmed twice at once is not a double payment: never refund it.
      if (await alreadyProcessedResponse(res, razorpay_order_id)) return;
      const recentOrder = await prisma.order.findFirst({
        where: { userId: req.user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) }, status: { not: "CANCELLED" } },
        select: { orderNumber: true },
      }).catch(() => null);
      if (recentOrder) {
        autoRefunded = await refundDuplicatePayment({
          gateway: String(paymentGateway || "RAZORPAY").toUpperCase(),
          paymentConfig,
          paymentId: razorpay_payment_id,
          orderRef: razorpay_order_id,
          paytmTxn,
          userId: req.user.id,
        });
        if (paytmTxn) {
          await prisma.paytmTransaction.update({ where: { id: paytmTxn.id }, data: { status: autoRefunded ? "REFUNDED_DUPLICATE" : paytmTxn.status } }).catch(() => null);
        }
        if (autoRefunded) {
          if (!paytmTxn) await prisma.paytmTransaction.updateMany({ where: { orderId: String(razorpay_order_id), userId: req.user.id }, data: { status: "REFUNDED_DUPLICATE", nextCheckAt: null } }).catch(() => null);
          throw new ApiError(409, `You already placed order #${recentOrder.orderNumber}. This second payment was a duplicate and is being refunded to you automatically.`);
        }
      }
    }

    // The payment was verified as real above, so if order creation itself fails (stock race, a crash
    // mid-transaction...) the customer's money would sit unmatched. Alert admin right away.
    // Not sent for harmless repeats (already processed / duplicate) that were handled above.
    const benign = error.message === "Payment already processed" || error.code === "P2002";
    if (!paytmTxn && !benign && error.statusCode < 500) {
      // Reported to the shop below, so paymentRecovery.js has nothing left to do
      await prisma.paytmTransaction.updateMany({
        where: { orderId: String(razorpay_order_id), userId: req.user.id, status: "INITIATED" },
        data: { status: "NEEDS_REVIEW", nextCheckAt: null },
      }).catch((e) => console.error("Checkout record update failed:", e.message));
    }
    if (!benign && !autoRefunded) {
      try {
        const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
        const gwLabel = String(paymentGateway || "RAZORPAY");
        if (adminEmail && razorpay_payment_id) {
          await sendEmail({
            email: adminEmail,
            subject: `URGENT: ${gwLabel} payment ${razorpay_payment_id} captured but order creation failed`,
            html: `
              <h2>A captured ${gwLabel} payment has no order</h2>
              <p>Payment ID: <b>${razorpay_payment_id}</b></p>
              <p>Gateway order/transaction ID: <b>${razorpay_order_id}</b></p>
              <p>User ID: <b>${req.user?.id || "unknown"}</b></p>
              <p>Error: ${error.message || "unknown error"}</p>
              <p>The customer's money was captured but no order was created on our side.
              Check the ${gwLabel} dashboard for this payment and create/refund the order manually.</p>
            `,
          });
        }
      } catch (alertError) {
        console.error("Failed to send orphaned-payment alert email:", alertError);
      }
    }

    if (error.code === "P2002") {
      throw new ApiError(400, "Duplicate payment record");
    }

    if (error.code === "P2025") {
      throw new ApiError(404, "Related record not found");
    }

    throw new ApiError(
      error.statusCode || 500,
      error.message || "Payment verification failed"
    );
  }
});

// Get order history
export const getOrderHistory = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { page = 1, limit = 10 } = req.query;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const take = parseInt(limit);

  // Get total count
  const totalOrders = await prisma.order.count({
    where: { userId },
  });

  // Get orders with pagination
  const orders = await prisma.order.findMany({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: {
                where: { isPrimary: true },
                take: 1,
              },
            },
          },
          variant: {
            include: {
              attributes: {
                include: {
                  attributeValue: {
                    include: {
                      attribute: true,
                    },
                  },
                },
              },
              images: {
                where: { isPrimary: true },
                take: 1,
              },
            },
          },
          returnRequests: {
            select: {
              id: true,
              status: true,
              reason: true,
              customReason: true,
              createdAt: true,
              processedAt: true,
            },
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      },
      tracking: true,
      razorpayPayment: {
        select: {
          paymentMethod: true,
          status: true,
          razorpayPaymentId: true,
        },
      },
      coupon: {
        select: {
          code: true,
          discountType: true,
          discountValue: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

  // Format response
  const formattedOrders = orders.map((order) => {
    // Ensure we use the original total without modifying it
    const originalTotal = parseFloat(order.total);

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      date: order.createdAt,
      status: order.status,
      // Use the original stored total
      total: originalTotal,
      subTotal: parseFloat(order.subTotal),
      shippingCost: parseFloat(order.shippingCost) || 0,
      tax: parseFloat(order.tax) || 0,
      discount: parseFloat(order.discount) || 0,
      couponCode: order.couponCode || null,
      couponDetails: order.coupon
        ? {
          code: order.coupon.code,
          discountType: order.coupon.discountType,
          discountValue: parseFloat(order.coupon.discountValue),
        }
        : null,
      paymentMethod: order.razorpayPayment?.paymentMethod || "ONLINE",
      paymentStatus: order.razorpayPayment?.status || order.status,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        name: item.product.name,
        image: item.product.images[0]
          ? getFileUrl(item.product.images[0].url)
          : null,
        slug: item.product.slug,
        // Extract all attributes dynamically
        attributes: (() => {
          if (!item.variant?.attributes) return {};
          const attributesMap = {};
          item.variant.attributes.forEach((vav) => {
            const attrName = vav.attributeValue?.attribute?.name;
            const attrValue = vav.attributeValue?.value;
            if (attrName && attrValue) {
              attributesMap[attrName] = attrValue;
            }
          });
          return attributesMap;
        })(),
        // Backward compatibility - keep color and size for existing code
        color: (() => {
          const colorAttr = item.variant?.attributes?.find(
            (attr) => attr.attributeValue?.attribute?.name === "Color"
          );
          return colorAttr?.attributeValue?.value || null;
        })(),
        size: (() => {
          const sizeAttr = item.variant?.attributes?.find(
            (attr) => attr.attributeValue?.attribute?.name === "Size"
          );
          return sizeAttr?.attributeValue?.value || null;
        })(),
        price: parseFloat(item.price),
        quantity: item.quantity,
        subtotal: parseFloat(item.subtotal),
        // Flash sale info
        flashSale: item.flashSaleId ? {
          id: item.flashSaleId,
          name: item.flashSaleName,
          discountPercentage: item.flashSaleDiscount,
          originalPrice: item.originalPrice ? parseFloat(item.originalPrice) : null,
        } : null,
        // Include return request information
        returnRequest: item.returnRequests && item.returnRequests.length > 0
          ? {
            id: item.returnRequests[0].id,
            status: item.returnRequests[0].status,
            reason: item.returnRequests[0].reason,
            customReason: item.returnRequests[0].customReason,
            createdAt: item.returnRequests[0].createdAt,
            processedAt: item.returnRequests[0].processedAt,
          }
          : null,
      })),
      tracking: order.tracking
        ? {
          carrier: order.tracking.carrier,
          trackingNumber: order.tracking.trackingNumber,
          status: order.tracking.status,
          estimatedDelivery: order.tracking.estimatedDelivery,
        }
        : null,
    };
  });

  res.status(200).json(
    new ApiResponsive(
      200,
      {
        orders: formattedOrders,
        pagination: {
          total: totalOrders,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(totalOrders / parseInt(limit)),
        },
      },
      "Order history fetched successfully"
    )
  );
});

// Get order details by ID
export const getOrderDetails = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { orderId } = req.params;

  // Get order with details
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
    },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: {
                where: { isPrimary: true },
                take: 1,
              },
            },
          },
          variant: {
            include: {
              attributes: {
                include: {
                  attributeValue: {
                    include: {
                      attribute: true,
                    },
                  },
                },
              },
              images: {
                where: { isPrimary: true },
                take: 1,
              },
            },
          },
          // Include return requests for each item
          returnRequests: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      },
      orderBundles: true,
      shippingAddress: true,
      tracking: {
        include: {
          updates: {
            orderBy: {
              timestamp: "desc",
            },
          },
        },
      },
      razorpayPayment: true,
      coupon: {
        select: {
          code: true,
          description: true,
          discountType: true,
          discountValue: true,
        },
      },
    },
  });

  if (!order) {
    throw new ApiError(404, "Order not found");
  }

  // Format response - use original values to maintain historical pricing
  const formattedOrder = {
    id: order.id,
    orderNumber: order.orderNumber,
    date: order.createdAt,
    status: order.status,
    cancelReason: order.cancelReason || null,
    cancelledAt: order.cancelledAt || null,
    cancelledBy: order.cancelledBy || null,
    subTotal: parseFloat(order.subTotal),
    tax: parseFloat(order.tax),
    shippingCost: parseFloat(order.shippingCost),
    discount: parseFloat(order.discount) || 0,
    // Use the original total stored in the database to preserve historical pricing
    total: parseFloat(order.total),
    paymentMethod: order.razorpayPayment?.paymentMethod || "ONLINE",
    paymentId: order.razorpayPayment?.razorpayPaymentId,
    paymentStatus: order.razorpayPayment?.status || order.status,
    notes: order.notes,
    couponCode: order.couponCode,
    couponId: order.couponId,
    // Add detailed coupon information
    couponDetails: order.coupon
      ? {
        code: order.coupon.code,
        description: order.coupon.description,
        discountType: order.coupon.discountType,
        discountValue: parseFloat(order.coupon.discountValue),
      }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.product.name,
      image: item.product.images[0]
        ? getFileUrl(item.product.images[0].url)
        : null,
      slug: item.product.slug,
      color: item.variant.color?.name,
      size: item.variant.size?.name || null,
      price: parseFloat(item.price),
      quantity: item.quantity,
      subtotal: parseFloat(item.subtotal),
      // Flash sale info
      flashSale: item.flashSaleId ? {
        id: item.flashSaleId,
        name: item.flashSaleName,
        discountPercentage: item.flashSaleDiscount,
        originalPrice: item.originalPrice ? parseFloat(item.originalPrice) : null,
      } : null,
      // Include return request information
      returnRequest: item.returnRequests && item.returnRequests.length > 0
        ? {
          id: item.returnRequests[0].id,
          status: item.returnRequests[0].status,
          reason: item.returnRequests[0].reason,
          customReason: item.returnRequests[0].customReason,
          createdAt: item.returnRequests[0].createdAt,
          processedAt: item.returnRequests[0].processedAt,
        }
        : null,
    })),
    orderBundles: order.orderBundles ? order.orderBundles.map((bundle) => ({
      id: bundle.id,
      bundleName: bundle.bundleName,
      bundlePrice: parseFloat(bundle.bundlePrice),
      actualPrice: parseFloat(bundle.actualPrice),
      savings: parseFloat(bundle.savings),
      selectedProducts: bundle.selectedProducts || [],
    })) : [],
    shippingAddress: order.shippingAddress,
    billingAddress: order.billingAddressSameAsShipping
      ? order.shippingAddress
      : order.billingAddress,
    tracking: order.tracking
      ? {
        carrier: order.tracking.carrier,
        trackingNumber: order.tracking.trackingNumber,
        status: order.tracking.status,
        estimatedDelivery: order.tracking.estimatedDelivery,
        updates: order.tracking.updates.map((update) => ({
          status: update.status,
          timestamp: update.timestamp,
          location: update.location,
          description: update.description,
        })),
      }
      : null,
  };

  res
    .status(200)
    .json(
      new ApiResponsive(
        200,
        formattedOrder,
        "Order details fetched successfully"
      )
    );
});

// Cancel order
export const cancelOrder = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { orderId } = req.params;
  const { reason } = req.body;

  if (!reason) {
    throw new ApiError(400, "Cancellation reason is required");
  }

  // Find order
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
    },
    include: {
      items: {
        include: {
          variant: true,
        },
      },
    },
  });

  if (!order) {
    throw new ApiError(404, "Order not found");
  }

  // Only allow cancellation for certain statuses (allow PAID if not yet shipped)
  const allowedStatuses = ["PENDING", "CONFIRMED", "PROCESSING", "PAID"];
  if (!allowedStatuses.includes(order.status)) {
    throw new ApiError(400, "This order cannot be cancelled");
  }

  // Process cancellation in transaction
  await prisma.$transaction(async (tx) => {
    // 1. Update order status
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "CANCELLED",
        cancelReason: reason,
        cancelledAt: new Date(),
        cancelledBy: userId,
      },
    });

    // 2. Return items to inventory
    for (const item of order.items) {
      // Update inventory
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: {
          quantity: {
            increment: item.quantity,
          },
        },
      });

      // Log inventory change
      await tx.inventoryLog.create({
        data: {
          variantId: item.variantId,
          quantityChange: item.quantity,
          reason: "cancellation",
          referenceId: order.id,
          previousQuantity: item.variant.quantity,
          newQuantity: item.variant.quantity + item.quantity,
          createdBy: userId,
        },
      });
    }

    // 3. Handle payment refund if needed (just mark as refund pending)
    if (order.razorpayPayment) {
      await tx.razorpayPayment.update({
        where: { orderId },
        data: {
          status: "REFUNDED",
        },
      });
    }
  });

  // Cancel the courier shipment if it exists (outside transaction, non-blocking)
  if (order.shiprocketOrderId) {
    try {
      const { cancelShiprocketOrder, getShiprocketSettings } = await import("../utils/shiprocket.js");
      const settings = await getShiprocketSettings();
      if (settings.isEnabled) {
        await cancelShiprocketOrder(order.shiprocketOrderId);
        // Update order shiprocket status
        await prisma.order.update({
          where: { id: orderId },
          data: { shiprocketStatus: "CANCELLED" },
        });
        console.log(`Shiprocket order ${order.shiprocketOrderId} cancelled`);
      }
    } catch (error) {
      console.error("Failed to cancel Shiprocket order:", error.message);
      // Non-critical - order is already cancelled in our system
    }
  } else if (order.delhiveryWaybill) {
    try {
      const { cancelDelhiveryShipment, getDelhiverySettings } = await import("../utils/delhivery.js");
      const settings = await getDelhiverySettings();
      if (settings.isEnabled) {
        await cancelDelhiveryShipment(order.delhiveryWaybill);
        await prisma.order.update({
          where: { id: orderId },
          data: { delhiveryStatus: "CANCELLED" },
        });
        console.log(`Delhivery shipment ${order.delhiveryWaybill} cancelled`);
      }
    } catch (error) {
      console.error("Failed to cancel Delhivery shipment:", error.message);
      // Non-critical - order is already cancelled in our system
    }
  } else if (order.extCourierWaybill) {
    try {
      const { cancelOrderShipment } = await import("../utils/couriers/index.js");
      await cancelOrderShipment(order);
    } catch (error) {
      console.error("Failed to cancel courier shipment:", error.message);
      // Non-critical - order is already cancelled in our system
    }
  }

  // Send cancellation emails
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });

    // Send cancellation email to user
    if (user && user.email) {
      await notifyCustomer({ event: "ORDER_CANCELLED", vars: { name: user.name || "Customer", order_number: order.orderNumber },
        email: user.email,
        subject: `Order #${order.orderNumber} Cancelled - ${process.env.STORE_NAME || "Florbloom"}`,
        html: getOrderCancelledTemplate({
          userName: user.name || "Customer",
          orderNumber: order.orderNumber,
          reason: reason || "Cancelled",
          refundAmount: order.razorpayPayment ? parseFloat(order.total) : null,
        }),
      });
      console.log(`Cancellation email sent to user ${user.email}`);
    }

    // Send cancellation notification to admin
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
    if (adminEmail) {
      await sendEmail({
        email: adminEmail,
        subject: `❌ Order #${order.orderNumber} Cancelled by Customer`,
        html: getAdminOrderCancelledTemplate({
          orderNumber: order.orderNumber,
          customerName: user?.name || "Guest",
          customerEmail: user?.email || "No email",
          reason: reason || "No reason provided",
          total: parseFloat(order.total).toFixed(2),
          cancelledBy: "user",
        }),
      });
      console.log(`Admin cancellation notification sent for order ${order.orderNumber}`);
    }
  } catch (emailError) {
    console.error("Cancellation email error:", emailError);
  }

  res
    .status(200)
    .json(
      new ApiResponsive(200, { success: true }, "Order cancelled successfully")
    );
});

// Paytm sends the customer back here (browser POST) after the payment page.
// We never trust that POST on its own: we check its checksum, then ask Paytm for the real status,
// and only then send the customer on to the storefront, which finishes the order via /payment/verify.
export const paytmCallback = asyncHandler(async (req, res) => {
  const clientUrl = (process.env.CLIENT_URL || process.env.FRONTEND_URL || "").replace(/\/+$/, "");
  const back = (orderId, status) =>
    res.redirect(`${clientUrl}/checkout/paytm-return?orderId=${encodeURIComponent(orderId || "")}&status=${status}`);

  const fields = req.body || {};
  const orderId = fields.ORDERID;
  if (!orderId) return back("", "failed");

  const txn = await prisma.paytmTransaction.findUnique({ where: { orderId: String(orderId) } });
  if (!txn) return back(orderId, "failed");

  try {
    const cfg = (await getPaymentGatewayConfig(txn.paymentOwnerId || txn.userId, "PAYTM")).paymentSettings;
    const checksumOk = await verifyPaytmCallback(fields, cfg.merchantKey);
    if (!checksumOk) {
      console.error("[Paytm] callback checksum mismatch for", orderId);
      return back(orderId, "failed");
    }
    const status = await getPaytmTransactionStatus({ config: cfg, orderId: txn.orderId });
    if (txn.status !== "USED") {
      await prisma.paytmTransaction.update({
        where: { id: txn.id },
        data: {
          status: status.success ? "SUCCESS" : status.pending ? "INITIATED" : "FAILED",
          gatewayResponse: status.raw,
        },
      });
    }
    return back(orderId, status.success ? "success" : status.pending ? "pending" : "failed");
  } catch (error) {
    console.error("[Paytm] callback error:", error.message);
    return back(orderId, "failed");
  }
});

// PhonePe calls this two ways: the customer's browser is sent back here after paying (form POST),
// and PhonePe's servers also post a base64 "response". Either way we ignore what the request says
// and ask PhonePe for the real status before doing anything.
export const phonepeReturn = asyncHandler(async (req, res) => {
  const clientUrl = (process.env.CLIENT_URL || process.env.FRONTEND_URL || "").replace(/\/+$/, "");
  const isServerCall = !!req.body?.response && !req.body?.transactionId;
  const back = (orderId, status) =>
    res.redirect(`${clientUrl}/checkout/paytm-return?gateway=PHONEPE&orderId=${encodeURIComponent(orderId || "")}&status=${status}`);

  let transactionId = req.body?.transactionId || req.body?.merchantTransactionId;
  if (!transactionId && req.body?.response) {
    try {
      const decoded = JSON.parse(Buffer.from(req.body.response, "base64").toString());
      transactionId = decoded?.data?.merchantTransactionId;
    } catch {
      /* ignored: handled below */
    }
  }
  const reply = (status) => (isServerCall ? res.status(200).json({ received: true, status }) : back(transactionId, status));
  if (!transactionId) return reply("failed");

  const txn = await prisma.paytmTransaction.findUnique({ where: { orderId: String(transactionId) } });
  if (!txn || txn.gateway !== "PHONEPE") return reply("failed");

  try {
    const c = (await getPaymentGatewayConfig(txn.paymentOwnerId || txn.userId, "PHONEPE")).paymentSettings;
    const st = await getPhonePeStatus({
      config: { merchantId: c.phonepeMerchantId, saltKey: c.phonepeSaltKey, saltIndex: c.phonepeSaltIndex, mode: c.mode },
      transactionId: txn.orderId,
    });
    if (txn.status !== "USED") {
      await prisma.paytmTransaction.update({
        where: { id: txn.id },
        data: { status: st.success ? "SUCCESS" : st.pending ? "INITIATED" : "FAILED", gatewayResponse: st.raw },
      });
    }
    return reply(st.success ? "success" : st.pending ? "pending" : "failed");
  } catch (error) {
    console.error("[PhonePe] callback error:", error.message);
    return reply("failed");
  }
});

// Create Cash on Delivery order
// PhonePe Callback Handler (legacy, no longer routed)
export const phonePeCallback = asyncHandler(async (req, res) => {
  try {
    // PhonePe sends callback as POST with base64 encoded response
    const { response } = req.body;

    if (!response) {
      throw new ApiError(400, "Response data is required");
    }

    // Decode response
    const decodedResponse = JSON.parse(Buffer.from(response, "base64").toString());
    const {
      success,
      code,
      message,
      data
    } = decodedResponse;

    const transactionId = data?.merchantTransactionId;

    if (!transactionId) {
      throw new ApiError(400, "Transaction ID is required");
    }

    // Get stored transaction
    const storedTransaction = await prisma.phonePeTransaction.findUnique({
      where: { transactionId },
    });

    if (!storedTransaction) {
      throw new ApiError(404, "Transaction not found");
    }

    const orderData = JSON.parse(storedTransaction.orderData);

    // Check payment status
    if (success && code === "PAYMENT_SUCCESS") {
      // Payment successful - create order (similar to createCashOrder)
      const userId = orderData.userId;

      // Get cart items with bundle support
      const cartItems = await prisma.cartItem.findMany({
        where: { userId },
        include: {
          productVariant: {
            include: {
              product: { include: { pricingSlabs: { orderBy: { minQty: "desc" } } } },
              pricingSlabs: { orderBy: { minQty: "desc" } },
            },
          },
          bundleCampaign: {
            include: {
              pricingSlabs: { orderBy: { itemCount: 'asc' } }
            }
          },
        },
      });

      // Separate normal and bundle items
      const normalCartItems = cartItems.filter(
        (item) => item.cartItemType === "NORMAL" || !item.cartItemType
      );
      const bundleCartItems = cartItems.filter(
        (item) => item.cartItemType === "BUNDLE"
      );

      if (cartItems.length === 0) {
        throw new ApiError(400, "Cart is empty");
      }

      // Calculate totals for normal items
      let subTotal = 0;
      // Slab price + active flash sale, same as cart / Razorpay / COD.
      const unitPrice = await buildUnitPriceFn(normalCartItems, prisma);
      for (const item of normalCartItems) {
        const variant = item.productVariant;
        const price = unitPrice(variant, item.quantity);
        subTotal += price * item.quantity;
      }

      // Process bundle items - recalculate price server-side
      const processedBundles = [];
      for (const item of bundleCartItems) {
        const bundleData = item.bundleData || {};
        const campaign = item.bundleCampaign;

        if (!campaign || !campaign.isActive) continue;

        const selectedProductIds = bundleData.selectedProductIds || [];
        const itemCount = selectedProductIds.length;

        const matchingSlab = campaign.pricingSlabs.find(
          (s) => s.itemCount === itemCount
        );

        let bundlePrice;
        if (matchingSlab) {
          bundlePrice = parseFloat(matchingSlab.price);
        } else if (campaign.bundlePrice) {
          bundlePrice = parseFloat(campaign.bundlePrice);
        } else {
          continue;
        }

        const products = await prisma.product.findMany({
          where: { id: { in: selectedProductIds } },
          include: {
            variants: { take: 1, select: { price: true, salePrice: true, id: true, quantity: true } },
          },
        });

        let actualPrice = 0;
        for (const product of products) {
          const variant = product.variants[0];
          if (variant) {
            actualPrice += parseFloat(variant.salePrice || variant.price);
          }
        }

        subTotal += bundlePrice;
        processedBundles.push({
          item,
          campaign,
          selectedProductIds,
          bundlePrice,
          actualPrice,
          savings: actualPrice - bundlePrice,
          products,
        });
      }

      let discount = orderData.discountAmount || 0;
      const tax = 0;
      const shippingCost = 0;

      // Generate order number
      const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      // Create order
      const result = await prisma.$transaction(async (tx) => {
        // Create order
        const order = await tx.order.create({
          data: {
            orderNumber,
            userId,
            subTotal: subTotal.toFixed(2),
            tax: tax.toFixed(2),
            shippingCost,
            discount,
            total: (subTotal - discount).toFixed(2),
            paymentMethod: "PHONEPE",
            paymentGateway: orderData.paymentGateway,
            paymentMode: orderData.paymentMode,
            paymentOwnerId: orderData.paymentOwnerId,
            shippingAddressId: orderData.shippingAddressId,
            billingAddressSameAsShipping: orderData.billingAddressSameAsShipping,
            status: "PAID",
            couponCode: orderData.couponCode,
            couponId: orderData.couponId,
            notes: JSON.stringify({
              phonepeTransactionId: transactionId,
              phonepePaymentId: data?.transactionId,
            }),
          },
        });

        // Create order items for normal items
        for (const item of normalCartItems) {
          const variant = item.productVariant;
          const price = unitPrice(variant, item.quantity);
          const flash = unitPrice.flashSaleMap.get(variant.productId);
          if (flash) {
            await tx.flashSale.update({
              where: { id: flash.id },
              data: { soldCount: { increment: item.quantity } },
            });
          }

          // Create immutable product snapshot
          const primaryImage = variant.images?.find(img => img.isPrimary) || variant.images?.[0];
          const productSnapshot = {
            name: variant.product.name,
            slug: variant.product.slug,
            image: primaryImage ? getFileUrl(primaryImage.url) : (variant.product.image ? getFileUrl(variant.product.image) : null),
            sku: variant.sku,
            brand: variant.product.brand ? { id: variant.product.brand.id, name: variant.product.brand.name } : null,
            categories: (variant.product.categories || []).map(pc => ({ id: pc.categoryId, name: pc.category?.name })),
            variantAttributes: variant.attributes?.map(a => ({
              name: a.attributeValue?.attribute?.name,
              value: a.attributeValue?.value,
            })) || [],
            originalPrice: parseFloat(variant.price),
            salePrice: variant.salePrice ? parseFloat(variant.salePrice) : null,
            paidPrice: price,
            ...(item.personalisation && { personalisation: item.personalisation }),
          };

          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: variant.productId,
              variantId: item.productVariantId,
              price,
              quantity: item.quantity,
              subtotal: price * item.quantity,
              productSnapshot,
              ...(flash && {
                flashSaleId: flash.id,
                flashSaleName: flash.name,
                flashSaleDiscount: flash.discountPercentage,
                originalPrice: calculateSlabPrice(variant, item.quantity),
              }),
            },
          });

          // Update inventory
          await tx.productVariant.update({
            where: { id: item.productVariantId },
            data: {
              quantity: {
                decrement: item.quantity,
              },
            },
          });

          // Log inventory change
          await tx.inventoryLog.create({
            data: {
              variantId: item.productVariantId,
              quantityChange: -item.quantity,
              reason: "sale",
              referenceId: order.id,
              previousQuantity: item.productVariant.quantity,
              newQuantity: item.productVariant.quantity - item.quantity,
              createdBy: userId,
            },
          });
        }

        // Process bundle items
        for (const bundle of processedBundles) {
          const { campaign, selectedProductIds, bundlePrice, actualPrice, savings, products } = bundle;

          // Create OrderBundle record
          await tx.orderBundle.create({
            data: {
              orderId: order.id,
              bundleCampaignId: campaign.id,
              bundleName: campaign.title,
              bundlePrice,
              actualPrice,
              savings,
              selectedProducts: selectedProductIds.map((pid) => {
                const product = products.find((p) => p.id === pid);
                const variant = product?.variants[0];
                return {
                  productId: pid,
                  variantId: variant?.id,
                  name: product?.name,
                  price: parseFloat(variant?.salePrice || variant?.price || 0),
                };
              }),
            },
          });

          // Create individual OrderItems for each selected product and decrement inventory.
          // Each item gets its share of the bundle price (not its full price), so the items
          // add up to what the customer paid and product revenue reports stay correct.
          const bundleProducts = products.filter((p) => p.variants[0]);
          const normalPrices = bundleProducts.map((p) => parseFloat(p.variants[0].salePrice || p.variants[0].price));
          const bundleShares = splitBundlePrice(bundlePrice, normalPrices);
          for (const [idx, product] of bundleProducts.entries()) {
            const variant = product.variants[0];

            const productPrice = bundleShares[idx];

            await tx.orderItem.create({
              data: {
                orderId: order.id,
                productId: product.id,
                variantId: variant.id,
                price: productPrice,
                quantity: 1,
                subtotal: productPrice,
                originalPrice: normalPrices[idx],
              },
            });

            // Decrement inventory
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { quantity: { decrement: 1 } },
            });

            // Log inventory change
            await tx.inventoryLog.create({
              data: {
                variantId: variant.id,
                quantityChange: -1,
                reason: "bundle_sale",
                referenceId: order.id,
                previousQuantity: variant.quantity,
                newQuantity: variant.quantity - 1,
                createdBy: userId,
              },
            });
          }
        }

        // Clear cart
        await tx.cartItem.deleteMany({
          where: { userId },
        });

        // Update transaction status
        await tx.phonePeTransaction.update({
          where: { transactionId },
          data: { status: "SUCCESS", orderId: order.id },
        });

        return order;
      });

      // Redirect to success page
      res.redirect(`${process.env.CLIENT_URL}/account/orders?success=true&orderId=${result.id}`);
    } else {
      // Payment failed
      await prisma.phonePeTransaction.update({
        where: { transactionId },
        data: { status: "FAILED", errorMessage: message || code },
      });

      res.redirect(`${process.env.CLIENT_URL}/payment/failed?transactionId=${transactionId}&error=${encodeURIComponent(message || code)}`);
    }
  } catch (error) {
    console.error("PhonePe callback error:", error);
    res.redirect(`${process.env.CLIENT_URL}/payment/failed?error=${encodeURIComponent(error.message)}`);
  }
});

export const createCashOrder = asyncHandler(async (req, res) => {
  const {
    shippingAddressId,
    billingAddressSameAsShipping = true,
    billingAddress,
    couponCode: requestCouponCode,
    couponId: requestCouponId,
    notes,
  } = req.body;

  if (!shippingAddressId) {
    throw new ApiError(400, "Shipping address is required");
  }

  // Check payment settings
  const paymentSettings = await prisma.paymentSettings.findFirst();
  if (!paymentSettings || !paymentSettings.cashEnabled) {
    throw new ApiError(400, "Cash on Delivery is not enabled");
  }

  try {
    // Get user's cart items
    const userId = req.user.id;
    const cartItems = await prisma.cartItem.findMany({
      where: { userId },
      include: {
        productVariant: {
          include: {
            product: {
              include: {
                images: {
                  where: { isPrimary: true },
                  take: 1,
                },
                pricingSlabs: {
                  orderBy: { minQty: 'desc' }
                },
                categories: true,
              },
            },
            attributes: {
              include: {
                attributeValue: {
                  include: {
                    attribute: true,
                  },
                },
              },
            },
            pricingSlabs: {
              orderBy: { minQty: 'desc' }
            }
          },
        },
        bundleCampaign: {
          include: {
            pricingSlabs: {
              orderBy: { itemCount: 'asc' }
            }
          }
        },
      },
    });

    // Separate normal and bundle items
    const normalCartItems = cartItems.filter(
      (item) => item.cartItemType === "NORMAL" || !item.cartItemType
    );
    const bundleCartItems = cartItems.filter(
      (item) => item.cartItemType === "BUNDLE"
    );

    assertStockForAll(normalCartItems);
    if (!cartItems.length) {
      throw new ApiError(400, "No items in cart");
    }

    // Check if user has an active coupon
    const userCoupon = await prisma.userCoupon.findFirst({
      where: {
        userId,
        isActive: true,
      },
      include: {
        coupon: { include: { categories: true, products: true, brands: true } },
      },
    });

    // Verify shipping address
    const shippingAddress = await prisma.address.findFirst({
      where: {
        id: shippingAddressId,
        userId,
      },
    });

    if (!shippingAddress) {
      throw new ApiError(404, "Shipping address not found");
    }

    const giftDetails = await readOrderFor({ body: req.body, userId, address: shippingAddress, cash: true });

    // Calculate order totals
    let subTotal = 0;
    let tax = 0;
    let discount = 0;
    let couponCode = null;
    let couponId = null;

    // Slab pricing: shared helper from utils/slabPrice.js (same logic as the cart).
    const unitPrice = await buildUnitPriceFn(normalCartItems, prisma);

    // Check inventory and calculate totals
    const processedItems = [];
    const processedBundles = [];
    const now = new Date();

    for (const item of normalCartItems) {
      const variant = item.productVariant;
      const product = variant.product;

      // Validate product is still available
      if (product.isDeleted) {
        throw new ApiError(400, `"${product.name}" has been removed from the store`);
      }
      if (!product.isActive) {
        throw new ApiError(400, `"${product.name}" is currently unavailable`);
      }

      await assertMOQ(variant.id, product.id, item.quantity, product.name);

      let price = calculateSlabPrice(variant, item.quantity);
      let flashSaleInfo = null;
      let priceBeforeFlashSale = price;

      // Check for active flash sale for this product
      const flashSaleProduct = await prisma.flashSaleProduct.findFirst({
        where: {
          productId: variant.product.id,
          flashSale: {
            isActive: true,
            startTime: { lte: now },
            endTime: { gte: now },
          },
        },
        include: {
          flashSale: {
            select: {
              id: true,
              name: true,
              discountPercentage: true,
            },
          },
        },
      });

      // Apply flash sale discount if applicable
      if (flashSaleProduct) {
        const discountAmount = (price * flashSaleProduct.flashSale.discountPercentage) / 100;
        price = Math.round((price - discountAmount) * 100) / 100;
        flashSaleInfo = {
          flashSaleId: flashSaleProduct.flashSale.id,
          flashSaleName: flashSaleProduct.flashSale.name,
          flashSaleDiscount: flashSaleProduct.flashSale.discountPercentage,
          originalPrice: priceBeforeFlashSale,
        };
      }

      const itemTotal = price * item.quantity;
      subTotal += itemTotal;

      // Check stock availability
      if (variant.quantity < item.quantity) {
        throw new ApiError(400, `Not enough stock for ${variant.product.name}`);
      }

      processedItems.push({
        item,
        price,
        subtotal: itemTotal,
        flashSaleInfo
      });
    }

    // Process bundle items - recalculate price server-side
    for (const item of bundleCartItems) {
      const bundleData = item.bundleData || {};
      const campaign = item.bundleCampaign;

      if (!campaign || campaign.isDeleted) {
        throw new ApiError(400, "A bundle in your cart is no longer available");
      }
      if (!campaign.isActive) {
        throw new ApiError(400, `Bundle "${campaign.title}" is no longer active`);
      }

      const bundleNow = new Date();
      if (campaign.startDate && new Date(campaign.startDate) > bundleNow) {
        throw new ApiError(400, `Bundle "${campaign.title}" has not started yet`);
      }
      if (campaign.endDate && new Date(campaign.endDate) < bundleNow) {
        throw new ApiError(400, `Bundle "${campaign.title}" has expired`);
      }

      const selectedProductIds = bundleData.selectedProductIds || [];
      const itemCount = selectedProductIds.length;

      const matchingSlab = campaign.pricingSlabs.find(
        (s) => s.itemCount === itemCount
      );

      let bundlePrice;
      if (matchingSlab) {
        bundlePrice = parseFloat(matchingSlab.price);
      } else if (campaign.bundlePrice) {
        bundlePrice = parseFloat(campaign.bundlePrice);
      } else {
        throw new ApiError(400, `No pricing configured for ${itemCount} items in bundle`);
      }

      const products = await prisma.product.findMany({
        where: { id: { in: selectedProductIds } },
        include: {
          variants: { take: 1, select: { price: true, salePrice: true, id: true, quantity: true } },
        },
      });

      // Validate bundle products
      for (const pid of selectedProductIds) {
        const p = products.find((bp) => bp.id === pid);
        if (!p) throw new ApiError(400, "A product in a bundle no longer exists");
        if (p.isDeleted) throw new ApiError(400, `"${p.name}" in a bundle has been removed`);
        if (!p.isActive) throw new ApiError(400, `"${p.name}" in a bundle is unavailable`);
      }

      let actualPrice = 0;
      for (const product of products) {
        const variant = product.variants[0];
        if (variant) {
          actualPrice += parseFloat(variant.salePrice || variant.price);
        }
      }

      subTotal += bundlePrice;
      processedBundles.push({
        item,
        campaign,
        selectedProductIds,
        bundlePrice,
        actualPrice,
        savings: actualPrice - bundlePrice,
        products,
      });
    }

    // Apply coupon discount if available
    if (userCoupon && userCoupon.coupon) {
      // Validate coupon is still valid
      if (userCoupon.coupon.isDeleted) {
        throw new ApiError(400, "The applied coupon is no longer valid");
      }
      if (!userCoupon.coupon.isActive) {
        throw new ApiError(400, "The applied coupon has been deactivated");
      }

      couponCode = userCoupon.coupon.code;
      couponId = userCoupon.coupon.id;

      // Same item-matched calculation as /coupons/verify (see calculateCouponDiscount).
      const discountInput = [
        ...cartItemsToDiscountInput(normalCartItems, unitPrice),
        ...bundleCartItems.map((item) => ({
          productId: null,
          brandId: null,
          categoryIds: [],
          price:
            item.bundleData?.bundlePrice ??
            item.bundleCampaign?.bundlePrice ??
            0,
          quantity: 1,
        })),
      ];
      const result = calculateCouponDiscount(userCoupon.coupon, discountInput);
      if (result.hasTargets && result.matchedItemCount === 0) {
        throw new ApiError(400, "This coupon does not apply to the products in your cart");
      }
      discount = result.discountAmount;
    } else {
      const applied = await resolveOrderCoupon({
        couponId: requestCouponId,
        couponCode: requestCouponCode,
        normalItems: normalCartItems,
        bundleItems: bundleCartItems,
        unitPrice,
        user: req.user,
        db: prisma,
      });
      if (applied.coupon) {
        couponCode = applied.coupon.code;
        couponId = applied.coupon.id;
        discount = applied.discountAmount;
      }
    }

    tax = 0;

    // Generate order number
    const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // Get COD charge from payment settings
    const codCharge = parseFloat(paymentSettings.codCharge) || 0;

    // Create order in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Slot check and order creation happen together, so a slot can't be overbooked
      const { charge: shippingCost, fields: delivery } = await resolveOrderDelivery({
        delivery: req.body.delivery,
        pincode: shippingAddress.postalCode,
        db: tx,
        lock: true,
      });

      // 1. Create the order
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          subTotal: subTotal.toFixed(2),
          tax: tax.toFixed(2),
          shippingCost: shippingCost.toFixed(2),
          discount,
          codCharge: codCharge.toFixed(2),
          total: (subTotal + shippingCost + codCharge - discount).toFixed(2),
          paymentMethod: "CASH",
          shippingAddressId,
          billingAddressSameAsShipping,
          billingAddress: !billingAddressSameAsShipping
            ? billingAddress
            : undefined,
          notes,
          ...delivery,
          ...giftDetails,
          status: "PENDING", // COD orders start as PENDING
          couponCode,
          couponId: couponId,
        },
      });

      // If a coupon was used, mark it as inactive for this user
      if (userCoupon && userCoupon.coupon) {
        await tx.userCoupon.update({
          where: {
            id: userCoupon.id,
          },
          data: {
            isActive: false,
          },
        });
      }

      // Count the use, so the coupon's usage limit works
      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      // 2. Create order items and update inventory
      const orderItems = [];
      for (const processedItem of processedItems) {
        const { item, price, subtotal, flashSaleInfo } = processedItem;
        const variant = item.productVariant;

        // Create immutable product snapshot
        const primaryImage = variant.images?.find(img => img.isPrimary) || variant.images?.[0];
        const productSnapshot = {
          name: variant.product.name,
          slug: variant.product.slug,
          image: primaryImage ? getFileUrl(primaryImage.url) : (variant.product.image ? getFileUrl(variant.product.image) : null),
          sku: variant.sku,
          brand: variant.product.brand ? { id: variant.product.brand.id, name: variant.product.brand.name } : null,
          categories: (variant.product.categories || []).map(pc => ({ id: pc.categoryId, name: pc.category?.name })),
          variantAttributes: variant.attributes?.map(a => ({
            name: a.attributeValue?.attribute?.name,
            value: a.attributeValue?.value,
          })) || [],
          originalPrice: parseFloat(variant.price),
          salePrice: variant.salePrice ? parseFloat(variant.salePrice) : null,
          paidPrice: price,
          ...(item.personalisation && { personalisation: item.personalisation }),
        };

        const orderItem = await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: variant.product.id,
            variantId: variant.id,
            price,
            quantity: item.quantity,
            subtotal,
            productSnapshot,
            ...(flashSaleInfo || {})
          },
        });
        orderItems.push(orderItem);

        // Update inventory
        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            quantity: {
              decrement: item.quantity,
            },
          },
        });

        // Update Flash Sale Sold Count
        if (flashSaleInfo?.flashSaleId) {
          await tx.flashSale.update({
            where: { id: flashSaleInfo.flashSaleId },
            data: { soldCount: { increment: item.quantity } },
          });
        }

        // Log inventory change
        await tx.inventoryLog.create({
          data: {
            variantId: variant.id,
            quantityChange: -item.quantity,
            reason: "sale",
            referenceId: order.id,
            previousQuantity: variant.quantity,
            newQuantity: variant.quantity - item.quantity,
            createdBy: userId,
          },
        });
      }

      // 2b. Process bundle items
      for (const bundle of processedBundles) {
        const { item, campaign, selectedProductIds, bundlePrice, actualPrice, savings, products } = bundle;

        // Create OrderBundle record
        await tx.orderBundle.create({
          data: {
            orderId: order.id,
            bundleCampaignId: campaign.id,
            bundleName: campaign.title,
            bundlePrice,
            actualPrice,
            savings,
            selectedProducts: selectedProductIds.map((pid) => {
              const product = products.find((p) => p.id === pid);
              const variant = product?.variants[0];
              return {
                productId: pid,
                variantId: variant?.id,
                name: product?.name,
                price: parseFloat(variant?.salePrice || variant?.price || 0),
              };
            }),
          },
        });

        // Create individual OrderItems for each selected product and decrement inventory.
        // Each item gets its share of the bundle price (not its full price), so the items
        // add up to what the customer paid and product revenue reports stay correct.
        const bundleProducts = products.filter((p) => p.variants[0]);
        const normalPrices = bundleProducts.map((p) => parseFloat(p.variants[0].salePrice || p.variants[0].price));
        const bundleShares = splitBundlePrice(bundlePrice, normalPrices);
        for (const [idx, product] of bundleProducts.entries()) {
          const variant = product.variants[0];

          const productPrice = bundleShares[idx];

          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: product.id,
              variantId: variant.id,
              price: productPrice,
              quantity: 1,
              subtotal: productPrice,
              originalPrice: normalPrices[idx],
            },
          });

          // Decrement inventory
          await tx.productVariant.update({
            where: { id: variant.id },
            data: { quantity: { decrement: 1 } },
          });

          // Log inventory change
          await tx.inventoryLog.create({
            data: {
              variantId: variant.id,
              quantityChange: -1,
              reason: "bundle_sale",
              referenceId: order.id,
              previousQuantity: variant.quantity,
              newQuantity: variant.quantity - 1,
              createdBy: userId,
            },
          });
        }
      }

      // 3. Clear the user's cart
      await tx.cartItem.deleteMany({
        where: { userId },
      });

      return { order, orderItems };
    });

    // Process referral reward (outside transaction to avoid blocking)
    processReferralReward(result.order.id, userId).catch((err) => {
      console.error("Referral reward processing error:", err);
    });

    // Process shipping with whichever courier is configured as default
    // (outside transaction, non-blocking).
    dispatchOrderForShipping(result.order.id).catch((err) => {
      console.error("Shipping order processing error:", err);
    });

    // Send order confirmation email
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (user && user.email) {
        const orderItems = await prisma.orderItem.findMany({
          where: { orderId: result.order.id },
          include: {
            product: true,
            variant: {
              include: {
                attributes: {
                  include: {
                    attributeValue: {
                      include: {
                        attribute: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        const emailItems = orderItems.map((item) => ({
          name: item.product.name,
          variant: item.variant.attributes
            .map((va) => `${va.attributeValue.attribute.name}: ${va.attributeValue.value}`)
            .join(", ") + (item.flashSaleName ? ` ⚡ ${item.flashSaleName} (-${item.flashSaleDiscount}%)` : "") + personalisationHtml(item),
          quantity: item.quantity,
          price: parseFloat(item.price).toFixed(2),
          originalPrice: item.originalPrice ? parseFloat(item.originalPrice).toFixed(2) : null,
        }));

        await notifyCustomer({ event: "ORDER_CONFIRMED", vars: { name: user.name || "Customer", order_number: result.order.orderNumber, amount: parseFloat(result.order.total).toFixed(2) },
          email: user.email,
          subject: `We have received your order - #${result.order.orderNumber}`,
          html: getOrderConfirmationTemplate({
            userName: user.name || "Valued Customer",
            orderNumber: result.order.orderNumber,
            orderDate: result.order.createdAt,
            paymentMethod: "Cash on Delivery",
            items: emailItems,
            subtotal: parseFloat(result.order.subTotal).toFixed(2),
            shipping: parseFloat(result.order.shippingCost || 0).toFixed(2),
            tax: parseFloat(result.order.tax || 0).toFixed(2),
            discount: parseFloat(result.order.discount || 0).toFixed(2),
            codCharge: parseFloat(result.order.codCharge || 0).toFixed(2),
            couponCode: result.order.couponCode || "",
            total: parseFloat(result.order.total).toFixed(2),
            shippingAddress: shippingAddress,
            delivery: describeDelivery(result.order),
            order: result.order,
          }),
        });

        // Send admin notification email for COD order
        try {
          const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER || process.env.STORE_EMAIL;
          if (adminEmail) {
            await sendEmail({
              email: adminEmail,
              subject: `🔔 New COD Order #${result.order.orderNumber} - ₹${parseFloat(result.order.total).toFixed(2)}`,
              html: getAdminNewOrderTemplate({
                orderNumber: result.order.orderNumber,
                customerName: user.name || "Guest",
                customerEmail: user.email,
                customerPhone: user.phone || "",
                orderDate: result.order.createdAt,
                paymentMethod: "Cash on Delivery",
                total: parseFloat(result.order.total).toFixed(2),
                items: emailItems,
                shippingAddress: shippingAddress,
            delivery: describeDelivery(result.order),
            order: result.order,
              }),
            });
            console.log(`Admin notification email sent for COD order ${result.order.orderNumber}`);
          }
        } catch (adminEmailError) {
          console.error("Admin notification email error:", adminEmailError);
        }
      }
    } catch (emailError) {
      console.error("Order confirmation email error:", emailError);
    }

    // Return success response
    return res.status(200).json(
      new ApiResponsive(
        200,
        {
          orderId: result.order.id,
          orderNumber: result.order.orderNumber,
          paymentMethod: "CASH",
          finalAmount: parseFloat(result.order.total),
        },
        "Cash on Delivery order created successfully"
      )
    );
  } catch (error) {
    console.error("Cash Order Creation Error:", error);

    if (error.code === "P2002") {
      throw new ApiError(400, "Duplicate order record");
    }

    if (error.code === "P2025") {
      throw new ApiError(404, "Related record not found");
    }

    throw new ApiError(
      error.statusCode || 500,
      error.message || "Cash order creation failed"
    );
  }
});

// Helper function to map Razorpay payment method to our enum
function mapRazorpayMethod(method) {
  const methodMap = {
    card: "CARD",
    netbanking: "NETBANKING",
    wallet: "WALLET",
    upi: "UPI",
    emi: "EMI",
  };

  return methodMap[method] || "OTHER";
}
