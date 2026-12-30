import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Loader2,
    CreditCard,
    Smartphone,
    Info,
    Eye,
    EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { CardGatewayCard } from "@/components/payments/CardGatewayCard";

interface PaymentGatewaySetting {
    id: string;
    gateway: "RAZORPAY" | "PHONEPE" | "PAYTM" | "STRIPE" | "PAYPAL";
    isActive: boolean;
    mode: "TEST" | "LIVE";
    razorpayKeyId?: string | null;
    razorpayKeySecret?: string | null;
    razorpayWebhookSecret?: string | null;
    phonepeMerchantId?: string | null;
    phonepeSaltKey?: string | null;
    phonepeSaltIndex?: string | null;
    paytmMerchantId?: string | null;
    paytmMerchantKey?: string | null;
    paytmWebsite?: string | null;
}

// Razorpay sends its messages here (server/utils/paymentRecovery.js)
const webhookUrl = `${String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "").replace(/\/api$/, "")}/api/webhooks/razorpay`;

export default function PaymentGatewaySettingsPage() {
    const { admin } = useAuth();
    const { t } = useLanguage();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [razorpaySettings, setRazorpaySettings] = useState<PaymentGatewaySetting | null>(null);
    const [phonepeSettings, setPhonepeSettings] = useState<PaymentGatewaySetting | null>(null);

    // Razorpay form state
    const [razorpayForm, setRazorpayForm] = useState({
        isActive: false,
        mode: "TEST" as "TEST" | "LIVE",
        keyId: "",
        keySecret: "",
        webhookSecret: "",
    });

    // PhonePe form state
    const [phonepeForm, setPhonepeForm] = useState({
        isActive: false,
        mode: "TEST" as "TEST" | "LIVE",
        merchantId: "",
        saltKey: "",
        saltIndex: "",
    });

    // Paytm form state
    const [paytmSettings, setPaytmSettings] = useState<PaymentGatewaySetting | null>(null);
    const [paytmForm, setPaytmForm] = useState({
        isActive: false,
        mode: "TEST" as "TEST" | "LIVE",
        merchantId: "",
        merchantKey: "",
        website: "",
    });
    const [showPaytmKey, setShowPaytmKey] = useState(false);

    // Show/hide secrets
    const [showRazorpaySecret, setShowRazorpaySecret] = useState(false);
    const [showRazorpayWebhook, setShowRazorpayWebhook] = useState(false);
    const [showPhonepeSalt, setShowPhonepeSalt] = useState(false);

    useEffect(() => {
        if (admin) {
            fetchSettings();
        }
    }, [admin]);

    const fetchSettings = async () => {
        if (!admin) return;

        try {
            setIsLoading(true);
            const response = await api.get(`/api/admin/payment-gateway-settings/${admin.id}`);

            if (response.data.success) {
                const settings = response.data.data || [];

                const razorpay = settings.find((s: PaymentGatewaySetting) => s.gateway === "RAZORPAY");
                const phonepe = settings.find((s: PaymentGatewaySetting) => s.gateway === "PHONEPE");

                if (razorpay) {
                    setRazorpaySettings(razorpay);
                    setRazorpayForm({
                        isActive: razorpay.isActive,
                        mode: razorpay.mode,
                        keyId: razorpay.razorpayKeyId || "",
                        keySecret: razorpay.razorpayKeySecret || "",
                        webhookSecret: razorpay.razorpayWebhookSecret || "",
                    });
                }

                const paytm = settings.find((s: PaymentGatewaySetting) => s.gateway === "PAYTM");
                if (paytm) {
                    setPaytmSettings(paytm);
                    setPaytmForm({
                        isActive: paytm.isActive,
                        mode: paytm.mode,
                        merchantId: paytm.paytmMerchantId || "",
                        merchantKey: paytm.paytmMerchantKey || "",
                        website: paytm.paytmWebsite || "",
                    });
                }

                if (phonepe) {
                    setPhonepeSettings(phonepe);
                    setPhonepeForm({
                        isActive: phonepe.isActive,
                        mode: phonepe.mode,
                        merchantId: phonepe.phonepeMerchantId || "",
                        saltKey: phonepe.phonepeSaltKey || "",
                        saltIndex: phonepe.phonepeSaltIndex || "",
                    });
                }
            }
        } catch (error: any) {
            console.error("Error fetching payment gateway settings:", error);
            if (error.response?.status !== 404) {
                toast.error("Failed to load payment gateway settings");
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleSaveRazorpay = async () => {
        if (!admin) return;

        if (razorpayForm.isActive && (!razorpayForm.keyId || !razorpayForm.keySecret)) {
            toast.error("Key ID and Key Secret are required when Razorpay is enabled");
            return;
        }

        try {
            setIsSaving(true);
            const response = await api.post(
                `/api/admin/payment-gateway-settings/${admin.id}`,
                {
                    gateway: "RAZORPAY",
                    isActive: razorpayForm.isActive,
                    mode: razorpayForm.mode,
                    razorpayKeyId: razorpayForm.keyId || null,
                    razorpayKeySecret: razorpayForm.keySecret || null,
                    razorpayWebhookSecret: razorpayForm.webhookSecret || null,
                }
            );

            if (response.data.success) {
                toast.success(t('payment_gateway_settings.razorpay.success'));
                fetchSettings();
                // Trigger window event to notify Payment Settings page
                window.dispatchEvent(new Event("paymentGatewayUpdated"));
            } else {
                toast.error(response.data.message || "Failed to save Razorpay settings");
            }
        } catch (error: any) {
            console.error("Error saving Razorpay settings:", error);
            toast.error(
                error.response?.data?.message || "Failed to save Razorpay settings"
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleSavePaytm = async () => {
        if (!admin) return;
        if (paytmForm.isActive && (!paytmForm.merchantId.trim() || (!paytmForm.merchantKey.trim() && !paytmSettings?.paytmMerchantKey))) {
            toast.error("Merchant ID and Merchant Key are required when Paytm is enabled");
            return;
        }
        try {
            setIsSaving(true);
            const response = await api.post(`/api/admin/payment-gateway-settings/${admin.id}`, {
                gateway: "PAYTM",
                isActive: paytmForm.isActive,
                mode: paytmForm.mode,
                paytmMerchantId: paytmForm.merchantId.trim() || null,
                paytmMerchantKey: paytmForm.merchantKey.trim() || null,
                paytmWebsite: paytmForm.website.trim(),
            });
            if (response.data.success) {
                toast.success("Paytm settings saved. Now switch Paytm on in Payment Settings.");
                fetchSettings();
                window.dispatchEvent(new Event("paymentGatewayUpdated"));
            } else {
                toast.error(response.data.message || "Failed to save Paytm settings");
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to save Paytm settings");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSavePhonepe = async () => {
        if (!admin) return;

        if (
            phonepeForm.isActive &&
            (!phonepeForm.merchantId || !phonepeForm.saltKey || !phonepeForm.saltIndex)
        ) {
            toast.error(
                "Merchant ID, Salt Key, and Salt Index are required when PhonePe is enabled"
            );
            return;
        }

        try {
            setIsSaving(true);
            const response = await api.post(
                `/api/admin/payment-gateway-settings/${admin.id}`,
                {
                    gateway: "PHONEPE",
                    isActive: phonepeForm.isActive,
                    mode: phonepeForm.mode,
                    phonepeMerchantId: phonepeForm.merchantId || null,
                    phonepeSaltKey: phonepeForm.saltKey || null,
                    phonepeSaltIndex: phonepeForm.saltIndex || null,
                }
            );

            if (response.data.success) {
                toast.success("PhonePe settings saved. Now switch PhonePe on in Payment Settings.");
                fetchSettings();
                // Trigger window event to notify Payment Settings page
                window.dispatchEvent(new Event("paymentGatewayUpdated"));
            } else {
                toast.error(response.data.message || "Failed to save PhonePe settings");
            }
        } catch (error: any) {
            console.error("Error saving PhonePe settings:", error);
            toast.error(
                error.response?.data?.message || "Failed to save PhonePe settings"
            );
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-[calc(100vh-200px)]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-semibold text-[#1F2937] tracking-tight">
                    {t('payment_gateway_settings.title')}
                </h1>
                <p className="text-[#9CA3AF] text-sm mt-1.5">
                    {t('payment_gateway_settings.description')}
                </p>
            </div>

            {/* Info Card */}
            <Card className="bg-blue-50 border-blue-200">
                <CardContent className="pt-6">
                    <div className="flex gap-3">
                        <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-blue-900">
                                {t('payment_gateway_settings.info_title')}
                            </p>
                            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                                <li>{t('payment_gateway_settings.info_list.1')}</li>
                                <li>{t('payment_gateway_settings.info_list.2')}</li>
                                <li>{t('payment_gateway_settings.info_list.3')}</li>
                                <li>{t('payment_gateway_settings.info_list.4')}</li>
                            </ul>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Razorpay Settings */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <CreditCard className="h-5 w-5" />
                        {t('payment_gateway_settings.razorpay.title')}
                    </CardTitle>
                    <CardDescription>
                        {t('payment_gateway_settings.razorpay.description')}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="space-y-0.5">
                            <Label htmlFor="razorpay-enabled" className="text-base font-medium">
                                {t('payment_gateway_settings.razorpay.enable')}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                {t('payment_gateway_settings.razorpay.enable_desc')}
                            </p>
                        </div>
                        <Switch
                            id="razorpay-enabled"
                            checked={razorpayForm.isActive}
                            onCheckedChange={(checked) =>
                                setRazorpayForm({ ...razorpayForm, isActive: checked })
                            }
                        />
                    </div>

                    {razorpayForm.isActive && (
                        <>
                            <div className="space-y-2">
                                <Label htmlFor="razorpay-mode">{t('payment_gateway_settings.razorpay.mode')}</Label>
                                <Select
                                    value={razorpayForm.mode}
                                    onValueChange={(value: "TEST" | "LIVE") =>
                                        setRazorpayForm({ ...razorpayForm, mode: value })
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="TEST">{t('payment_gateway_settings.razorpay.test_mode')}</SelectItem>
                                        <SelectItem value="LIVE">{t('payment_gateway_settings.razorpay.live_mode')}</SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-sm text-muted-foreground">
                                    {t('payment_gateway_settings.razorpay.mode_desc')}
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="razorpay-key-id">
                                    {t('payment_gateway_settings.razorpay.key_id')} <span className="text-red-500">*</span>
                                </Label>
                                <Input
                                    id="razorpay-key-id"
                                    value={razorpayForm.keyId}
                                    onChange={(e) =>
                                        setRazorpayForm({ ...razorpayForm, keyId: e.target.value })
                                    }
                                    placeholder="rzp_test_xxxxx or rzp_live_xxxxx"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="razorpay-key-secret">
                                    {t('payment_gateway_settings.razorpay.key_secret')} <span className="text-red-500">*</span>
                                </Label>
                                <div className="relative">
                                    <Input
                                        id="razorpay-key-secret"
                                        type={showRazorpaySecret ? "text" : "password"}
                                        value={razorpayForm.keySecret}
                                        onChange={(e) =>
                                            setRazorpayForm({ ...razorpayForm, keySecret: e.target.value })
                                        }
                                        placeholder={razorpaySettings?.razorpayKeySecret ? "Enter new key or leave to keep existing" : "Enter key secret"}
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute right-0 top-0 h-full"
                                        onClick={() => setShowRazorpaySecret(!showRazorpaySecret)}
                                    >
                                        {showRazorpaySecret ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </Button>
                                </div>
                                {razorpaySettings?.razorpayKeySecret && (
                                    <p className="text-xs text-muted-foreground">
                                        Current: {razorpaySettings.razorpayKeySecret} (Leave empty to keep existing)
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="razorpay-webhook-secret">{t('payment_gateway_settings.razorpay.webhook_secret')}</Label>
                                <div className="relative">
                                    <Input
                                        id="razorpay-webhook-secret"
                                        type={showRazorpayWebhook ? "text" : "password"}
                                        value={razorpayForm.webhookSecret}
                                        onChange={(e) =>
                                            setRazorpayForm({ ...razorpayForm, webhookSecret: e.target.value })
                                        }
                                        placeholder={razorpaySettings?.razorpayWebhookSecret ? "Enter new webhook secret or leave to keep existing" : "Enter webhook secret"}
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute right-0 top-0 h-full"
                                        onClick={() => setShowRazorpayWebhook(!showRazorpayWebhook)}
                                    >
                                        {showRazorpayWebhook ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </Button>
                                </div>
                                {razorpaySettings?.razorpayWebhookSecret && (
                                    <p className="text-xs text-muted-foreground">
                                        Current: {razorpaySettings.razorpayWebhookSecret} (Leave empty to keep existing)
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2 rounded-md border p-4">
                                <Label htmlFor="razorpay-webhook-url">Webhook address</Label>
                                <div className="flex gap-2">
                                    <Input id="razorpay-webhook-url" readOnly value={webhookUrl} onFocus={(e) => e.target.select()} />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            navigator.clipboard
                                                .writeText(webhookUrl)
                                                .then(() => toast.success("Address copied"))
                                                .catch(() => toast.error("Could not copy. Please select the address and copy it."))
                                        }
                                    >
                                        Copy
                                    </Button>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    With this, Razorpay tells the website about every payment, so an order is created even if the customer closes the page.
                                    In Razorpay, open Account &amp; Settings, then Webhooks, and add this address with the event <strong>payment.captured</strong>.
                                    Make up a long secret there and save the same one in Webhook Secret above.
                                </p>
                                {/localhost|127\.0\.0\.1/.test(webhookUrl) && (
                                    <p className="text-sm text-amber-700">
                                        This is an address on your own computer, which Razorpay can't reach. Set it up when the website is online.
                                    </p>
                                )}
                            </div>
                        </>
                    )}

                    <div className="flex justify-end gap-3 pt-4 border-t">
                        <Button
                            variant="outline"
                            onClick={() => fetchSettings()}
                            disabled={isSaving}
                        >
                            {t('payment_gateway_settings.razorpay.reset')}
                        </Button>
                        <Button onClick={handleSaveRazorpay} disabled={isSaving}>
                            {isSaving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    {t('payment_gateway_settings.razorpay.saving')}
                                </>
                            ) : (
                                t('payment_gateway_settings.razorpay.save_button')
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Paytm Settings */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Smartphone className="h-5 w-5" />
                        Paytm
                    </CardTitle>
                    <CardDescription>
                        Accept UPI, cards, net banking and Paytm wallet through Paytm Payment Gateway.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="space-y-0.5">
                            <Label htmlFor="paytm-enabled" className="text-base font-medium">Enable Paytm keys</Label>
                            <p className="text-sm text-muted-foreground">
                                Save your Paytm keys here. Then turn Paytm on for customers in Payment Settings.
                            </p>
                        </div>
                        <Switch
                            id="paytm-enabled"
                            checked={paytmForm.isActive}
                            onCheckedChange={(checked) => setPaytmForm({ ...paytmForm, isActive: checked })}
                        />
                    </div>

                    {paytmForm.isActive && (
                        <>
                            <div className="space-y-2">
                                <Label>Mode</Label>
                                <Select
                                    value={paytmForm.mode}
                                    onValueChange={(value: "TEST" | "LIVE") => setPaytmForm({ ...paytmForm, mode: value })}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="TEST">Test (staging, no real money)</SelectItem>
                                        <SelectItem value="LIVE">Live (real payments)</SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-sm text-muted-foreground">
                                    {paytmForm.mode === "TEST"
                                        ? "Use the TEST Merchant ID / Key with this mode. Payments go to Paytm's staging server and no real money moves."
                                        : "Use your LIVE (production) Merchant ID / Key. Customers are charged for real."}
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="paytm-mid">Merchant ID (MID) <span className="text-red-500">*</span></Label>
                                <Input
                                    id="paytm-mid"
                                    value={paytmForm.merchantId}
                                    onChange={(e) => setPaytmForm({ ...paytmForm, merchantId: e.target.value })}
                                    placeholder="e.g. YourMer12345678901234"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="paytm-key">Merchant Key <span className="text-red-500">*</span></Label>
                                <div className="relative">
                                    <Input
                                        id="paytm-key"
                                        type={showPaytmKey ? "text" : "password"}
                                        value={paytmForm.merchantKey}
                                        onChange={(e) => setPaytmForm({ ...paytmForm, merchantKey: e.target.value })}
                                        placeholder={paytmSettings?.paytmMerchantKey ? "Enter a new key or leave to keep the saved one" : "Enter merchant key"}
                                        autoComplete="off"
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="absolute right-0 top-0 h-full px-3"
                                        onClick={() => setShowPaytmKey(!showPaytmKey)}
                                    >
                                        {showPaytmKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                                <p className="text-sm text-muted-foreground">Stored encrypted. It is never shown again after saving.</p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="paytm-website">Website name (optional)</Label>
                                <Input
                                    id="paytm-website"
                                    value={paytmForm.website}
                                    onChange={(e) => setPaytmForm({ ...paytmForm, website: e.target.value })}
                                    placeholder={paytmForm.mode === "TEST" ? "WEBSTAGING (default for test)" : "DEFAULT (default for live)"}
                                />
                                <p className="text-sm text-muted-foreground">Leave empty unless Paytm gave you a different website name.</p>
                            </div>

                            <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-4 text-sm text-[#1E40AF] space-y-2">
                                <p className="font-medium">Where do I get these?</p>
                                <ul className="list-disc list-inside space-y-1">
                                    <li>
                                        <b>Test keys:</b> log in at{" "}
                                        <a className="underline" href="https://dashboard.paytm.com" target="_blank" rel="noreferrer">dashboard.paytm.com</a>{" "}
                                        → switch to <b>Test Data</b> → <b>Developers → API Keys</b>. Copy the Merchant ID and Merchant Key.
                                    </li>
                                    <li>
                                        <b>Live keys:</b> same page after your account is activated: switch to <b>Production</b> → <b>API Keys</b>.
                                    </li>
                                    <li>
                                        <b>Callback URL:</b> nothing to set up. The store sends it with every payment. If Paytm asks you to whitelist your website, add your store domain.
                                    </li>
                                </ul>
                            </div>
                        </>
                    )}

                    <div className="flex justify-end pt-4 border-t">
                        <Button onClick={handleSavePaytm} disabled={isSaving}>
                            {isSaving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                                </>
                            ) : (
                                "Save Paytm settings"
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Stripe and PayPal */}
            <CardGatewayCard gateway="STRIPE" />
            <CardGatewayCard gateway="PAYPAL" />

            {/* PhonePe Settings */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Smartphone className="h-5 w-5" />
                        PhonePe
                    </CardTitle>
                    <CardDescription>
                        Accept UPI, cards and net banking through PhonePe Payment Gateway.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="space-y-0.5">
                            <Label htmlFor="phonepe-enabled" className="text-base font-medium">Enable PhonePe keys</Label>
                            <p className="text-sm text-muted-foreground">
                                Save your PhonePe keys here. Then turn PhonePe on for customers in Payment Settings.
                            </p>
                        </div>
                        <Switch
                            id="phonepe-enabled"
                            checked={phonepeForm.isActive}
                            onCheckedChange={(checked) => setPhonepeForm({ ...phonepeForm, isActive: checked })}
                        />
                    </div>

                    {phonepeForm.isActive && (
                        <>
                            <div className="space-y-2">
                                <Label>Mode</Label>
                                <Select
                                    value={phonepeForm.mode}
                                    onValueChange={(value: "TEST" | "LIVE") => setPhonepeForm({ ...phonepeForm, mode: value })}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="TEST">Test (sandbox, no real money)</SelectItem>
                                        <SelectItem value="LIVE">Live (real payments)</SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-sm text-muted-foreground">
                                    {phonepeForm.mode === "TEST"
                                        ? "Use PhonePe's TEST credentials with this mode. Payments go to the sandbox and no real money moves."
                                        : "Use your LIVE (production) credentials. Customers are charged for real."}
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="phonepe-mid">Merchant ID <span className="text-red-500">*</span></Label>
                                <Input
                                    id="phonepe-mid"
                                    value={phonepeForm.merchantId}
                                    onChange={(e) => setPhonepeForm({ ...phonepeForm, merchantId: e.target.value })}
                                    placeholder="e.g. PGTESTPAYUAT (test) or your live merchant id"
                                />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                                <div className="space-y-2">
                                    <Label htmlFor="phonepe-salt">Salt Key <span className="text-red-500">*</span></Label>
                                    <div className="relative">
                                        <Input
                                            id="phonepe-salt"
                                            type={showPhonepeSalt ? "text" : "password"}
                                            value={phonepeForm.saltKey}
                                            onChange={(e) => setPhonepeForm({ ...phonepeForm, saltKey: e.target.value })}
                                            placeholder={phonepeSettings?.phonepeSaltKey ? "Enter a new key or leave to keep the saved one" : "Enter salt key"}
                                            autoComplete="off"
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="absolute right-0 top-0 h-full px-3"
                                            onClick={() => setShowPhonepeSalt(!showPhonepeSalt)}
                                        >
                                            {showPhonepeSalt ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </Button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="phonepe-index">Salt Index <span className="text-red-500">*</span></Label>
                                    <Input
                                        id="phonepe-index"
                                        value={phonepeForm.saltIndex}
                                        onChange={(e) => setPhonepeForm({ ...phonepeForm, saltIndex: e.target.value })}
                                        placeholder="1"
                                    />
                                </div>
                            </div>
                            <p className="text-sm text-muted-foreground -mt-3">The salt key is stored encrypted and never shown again after saving.</p>

                            <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-4 text-sm text-[#1E40AF] space-y-2">
                                <p className="font-medium">Where do I get these?</p>
                                <ul className="list-disc list-inside space-y-1">
                                    <li>
                                        <b>Live keys:</b> log in at{" "}
                                        <a className="underline" href="https://business.phonepe.com" target="_blank" rel="noreferrer">business.phonepe.com</a>{" "}
                                        → <b>Developer → API Keys</b>. Copy the Merchant ID, Salt Key and Salt Index (usually 1).
                                    </li>
                                    <li>
                                        <b>Test keys:</b> PhonePe provides sandbox credentials in their developer docs (
                                        <a className="underline" href="https://developer.phonepe.com" target="_blank" rel="noreferrer">developer.phonepe.com</a>
                                        ) or from your PhonePe account manager. The public sandbox values are Merchant ID <code>PGTESTPAYUAT</code>, Salt Index <code>1</code> and the salt key published in their docs.
                                    </li>
                                    <li>
                                        <b>Callback URL:</b> nothing to set up. The store sends it with every payment. If PhonePe asks you to whitelist your website, add your store domain.
                                    </li>
                                    <li>
                                        <b>Important:</b> this works with the Merchant ID + Salt Key kind of credentials. If PhonePe gave you a <i>Client ID / Client Secret</i> instead (their newer API), tell your developer: that needs a different setup.
                                    </li>
                                </ul>
                            </div>
                        </>
                    )}

                    <div className="flex justify-end pt-4 border-t">
                        <Button onClick={handleSavePhonepe} disabled={isSaving}>
                            {isSaving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                                </>
                            ) : (
                                "Save PhonePe settings"
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

