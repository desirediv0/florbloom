import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, CreditCard, Eye, EyeOff, Globe, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { useAuth } from "@/context/AuthContext";

type Gateway = "STRIPE" | "PAYPAL";
type Saved = {
  isActive: boolean;
  mode: "TEST" | "LIVE";
  stripeSecretKey?: string | null;
  paypalClientId?: string | null;
  paypalClientSecret?: string | null;
  gatewayCurrency?: string | null;
  currencyRate?: number | null;
};

const errMsg = (e: any) => e?.response?.data?.message || e?.message || "Something went wrong";

const INFO: Record<Gateway, { name: string; blurb: string; icon: typeof CreditCard; enabledKey: "stripeEnabled" | "paypalEnabled" }> = {
  STRIPE: { name: "Stripe", blurb: "Customers pay by card (and other methods you turn on in Stripe) on Stripe's secure page.", icon: CreditCard, enabledKey: "stripeEnabled" },
  PAYPAL: { name: "PayPal", blurb: "Customers pay with their PayPal account or card on PayPal's secure page.", icon: Globe, enabledKey: "paypalEnabled" },
};

export function CardGatewayCard({ gateway }: { gateway: Gateway }) {
  const { admin } = useAuth();
  const info = INFO[gateway];
  const Icon = info.icon;
  const [saved, setSaved] = useState<Saved | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [shown, setShown] = useState(false);
  const [live, setLive] = useState(false); // shown to customers
  const [form, setForm] = useState({ isActive: true, mode: "TEST" as "TEST" | "LIVE", secret: "", clientId: "", clientSecret: "", currency: "USD", rate: "" });

  const load = useCallback(async () => {
    if (!admin) return;
    try {
      const [g, p] = await Promise.all([
        api.get(`/api/admin/payment-gateway-settings/${admin.id}`),
        api.get("/api/admin/payment-settings"),
      ]);
      const s: Saved | undefined = (g.data.data || []).find((x: any) => x.gateway === gateway);
      setSaved(s || null);
      setLive(!!p.data.data[info.enabledKey]);
      if (s) {
        setForm({
          isActive: s.isActive, mode: s.mode, secret: s.stripeSecretKey || "", clientId: s.paypalClientId || "",
          clientSecret: s.paypalClientSecret || "", currency: s.gatewayCurrency || "USD", rate: s.currencyRate ? String(s.currencyRate) : "",
        });
      }
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [admin, gateway, info.enabledKey]);

  useEffect(() => { load(); }, [load]);

  const hasKeys = gateway === "STRIPE" ? !!saved?.stripeSecretKey : !!(saved?.paypalClientId && saved?.paypalClientSecret);
  const currency = form.currency.trim().toUpperCase() || "USD";

  const save = async () => {
    if (!admin) return;
    if (currency !== "INR" && !(Number(form.rate) > 0)) return toast.error(`Enter the exchange rate: how many ${currency} one INR is worth`);
    setBusy("save");
    try {
      await api.post(`/api/admin/payment-gateway-settings/${admin.id}`, {
        gateway,
        isActive: form.isActive,
        mode: form.mode,
        ...(gateway === "STRIPE"
          ? { stripeSecretKey: form.secret.trim() || undefined }
          : { paypalClientId: form.clientId.trim() || undefined, paypalClientSecret: form.clientSecret.trim() || undefined }),
        gatewayCurrency: currency,
        currencyRate: currency === "INR" ? null : Number(form.rate),
      });
      toast.success(`${info.name} saved`);
      window.dispatchEvent(new Event("paymentGatewayUpdated"));
      await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const test = async () => {
    if (!admin) return;
    setBusy("test");
    try {
      const r = await api.post(`/api/admin/payment-gateway-settings/${admin.id}/${gateway}/test`);
      toast.success(r.data.data.message);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const toggleLive = async (on: boolean) => {
    if (on && !hasKeys) return toast.error("Save your keys first");
    setBusy("live");
    try {
      await api.patch("/api/admin/payment-settings", { [info.enabledKey]: on });
      setLive(on);
      toast.success(on ? `${info.name} is now shown at checkout` : `${info.name} is hidden at checkout`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const eye = (
    <Button type="button" variant="ghost" size="icon" onClick={() => setShown(!shown)} aria-label={shown ? "Hide" : "Show"}>
      {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </Button>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="h-5 w-5" /> {info.name}
          {live && <span className="inline-flex items-center gap-1 text-xs font-normal text-green-600"><CheckCircle2 className="h-4 w-4" />Shown at checkout</span>}
        </CardTitle>
        <CardDescription>{info.blurb}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Mode</Label>
                <Select value={form.mode} onValueChange={(v: "TEST" | "LIVE") => setForm({ ...form, mode: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TEST">Test (no real money)</SelectItem>
                    <SelectItem value="LIVE">Live (real money)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  {form.mode === "TEST" ? `Use the ${info.name} TEST keys. Payments are practice payments.` : `Use the ${info.name} LIVE keys. Customers are charged for real.`}
                </p>
              </div>

              {gateway === "STRIPE" ? (
                <div className="space-y-2">
                  <Label htmlFor="stripe-secret">Secret key <span className="text-red-500">*</span></Label>
                  <div className="flex gap-1">
                    <Input id="stripe-secret" type={shown ? "text" : "password"} autoComplete="off" value={form.secret}
                      placeholder={saved?.stripeSecretKey ? "Enter a new key or leave to keep the saved one" : form.mode === "TEST" ? "sk_test_..." : "sk_live_..."}
                      onChange={(e) => setForm({ ...form, secret: e.target.value })} />
                    {eye}
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="pp-id">Client ID <span className="text-red-500">*</span></Label>
                    <Input id="pp-id" autoComplete="off" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="pp-secret">Client Secret <span className="text-red-500">*</span></Label>
                    <div className="flex gap-1">
                      <Input id="pp-secret" type={shown ? "text" : "password"} autoComplete="off" value={form.clientSecret}
                        placeholder={saved?.paypalClientSecret ? "Enter a new secret or leave to keep the saved one" : ""}
                        onChange={(e) => setForm({ ...form, clientSecret: e.target.value })} />
                      {eye}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`${gateway}-cur`}>Charge customers in</Label>
                <Input id={`${gateway}-cur`} maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} placeholder="INR" />
                <p className="text-sm text-muted-foreground">Customers who pick {info.name} see prices and pay in {currency}. Your store prices are in INR, so they are converted with the rate you set.</p>
              </div>
              {currency !== "INR" && (
                <div className="space-y-2">
                  <Label htmlFor={`${gateway}-rate`}>1 INR = how many {currency}? <span className="text-red-500">*</span></Label>
                  <Input id={`${gateway}-rate`} type="number" min="0" step="any" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} placeholder="e.g. 0.012" />
                  <p className="text-sm text-muted-foreground">Example: if 1 USD = 83 INR, enter 0.012. You update this rate when it changes. Orders stay in INR in your admin.</p>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-4 text-sm text-[#1E40AF] space-y-2">
              <p className="font-medium">Where do I get these?</p>
              {gateway === "STRIPE" ? (
                <ul className="list-disc list-inside space-y-1">
                  <li>Create or log in to your account at <a className="underline" href="https://dashboard.stripe.com/register" target="_blank" rel="noreferrer">dashboard.stripe.com</a>.</li>
                  <li><b>Test key:</b> switch on <b>Test mode</b> (top right), then open <a className="underline" href="https://dashboard.stripe.com/test/apikeys" target="_blank" rel="noreferrer">Developers, API keys</a> and copy the <b>Secret key</b> (starts with sk_test_).</li>
                  <li><b>Live key:</b> after Stripe activates your account, switch Test mode off and copy the live <b>Secret key</b> from <a className="underline" href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noreferrer">the same page</a> (starts with sk_live_).</li>
                  <li>Test card: 4242 4242 4242 4242, any future date, any CVC. Nothing else to set up: no webhook is needed.</li>
                </ul>
              ) : (
                <ul className="list-disc list-inside space-y-1">
                  <li>Log in at <a className="underline" href="https://developer.paypal.com/dashboard/" target="_blank" rel="noreferrer">developer.paypal.com</a> with your PayPal business account.</li>
                  <li><b>Test keys:</b> open <a className="underline" href="https://developer.paypal.com/dashboard/applications/sandbox" target="_blank" rel="noreferrer">Apps &amp; Credentials, Sandbox</a>, create an app and copy its <b>Client ID</b> and <b>Secret</b>. Pay with the sandbox buyer account shown under Testing tools.</li>
                  <li><b>Live keys:</b> same page, <a className="underline" href="https://developer.paypal.com/dashboard/applications/live" target="_blank" rel="noreferrer">Live tab</a>, create an app and copy its Client ID and Secret.</li>
                  <li>Payments are taken in USD (PayPal India accounts often cannot take INR). Set the USD rate above.</li>
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <div className="flex items-center gap-3">
                <Switch id={`${gateway}-live`} checked={live} onCheckedChange={toggleLive} disabled={busy === "live" || !hasKeys} />
                <Label htmlFor={`${gateway}-live`} className="text-sm">
                  Show {info.name} to customers at checkout
                  {!hasKeys && <span className="ml-1 text-muted-foreground">(save keys first)</span>}
                </Label>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={test} disabled={!!busy || !hasKeys}>
                  {busy === "test" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Test keys
                </Button>
                <Button onClick={save} disabled={!!busy}>
                  {busy === "save" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save {info.name}
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
