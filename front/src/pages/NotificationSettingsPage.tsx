import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Circle, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { usePermission } from "@/hooks/usePermission";

type Ev = { key: string; label: string; description: string; vars: string[]; sample: string; email: boolean; sms: boolean; templateId: string };
type Smtp = { host: string; port: number; secure: boolean; user: string; password: string; fromName: string; fromEmail: string; source: "admin" | "env" | "none" };
type Settings = { smtp: Smtp; msg91Enabled: boolean; msg91AuthKey: string; countryCode: string; authMethods: "EMAIL" | "PHONE" | "BOTH"; events: Ev[] };
type LogRow = { id: string; event: string; channel: string; recipient: string; status: string; error: string | null; createdAt: string; attempts: number; nextRetryAt: string | null; canRetry: boolean };

// One colour per way of sending, so a row can be read at a glance
const CHANNELS = [
  { key: "none", label: "Off", email: false, sms: false, on: "bg-gray-200 text-gray-700", dot: "bg-gray-400" },
  { key: "email", label: "Email", email: true, sms: false, on: "bg-blue-600 text-white", dot: "bg-blue-600" },
  { key: "sms", label: "SMS", email: false, sms: true, on: "bg-green-600 text-white", dot: "bg-green-600" },
  { key: "both", label: "Email + SMS", email: true, sms: true, on: "bg-purple-600 text-white", dot: "bg-purple-600" },
] as const;
const channelOf = (e: { email: boolean; sms: boolean }) => CHANNELS.find((c) => c.email === e.email && c.sms === e.sms) || CHANNELS[0];

const TABS = [
  { key: "login", label: "1. Login & Register", hint: "How customers sign in, and where their code goes" },
  { key: "orders", label: "2. Order messages", hint: "Order confirmed, delivered, cancelled..." },
  { key: "sms", label: "3. Email & SMS setup", hint: "Your email server and MSG91 key" },
  { key: "log", label: "4. Sent messages", hint: "What was sent, and what failed" },
] as const;

const OTP_KEY = "AUTH_OTP";
const errMsg = (e: any) => e?.response?.data?.message || e?.message || "Something went wrong";

function ChannelPicker({ ev, disabled, onChange }: { ev: Ev; disabled: boolean; onChange: (c: (typeof CHANNELS)[number]) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border p-1" role="radiogroup" aria-label={`How to send: ${ev.label}`}>
      {CHANNELS.map((c) => (
        <button key={c.key} type="button" role="radio" aria-checked={channelOf(ev).key === c.key} disabled={disabled}
          onClick={() => onChange(c)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:opacity-60 ${channelOf(ev).key === c.key ? c.on : "text-muted-foreground hover:bg-muted"}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

export default function NotificationSettingsPage() {
  const { canUpdate } = usePermission("settings");
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get("tab"))?.key || "login";
  const [data, setData] = useState<Settings | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [testMail, setTestMail] = useState("");
  const [testEvent, setTestEvent] = useState("");
  const [log, setLog] = useState<LogRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [filter, setFilter] = useState("ALL");

  const load = useCallback(async () => {
    try {
      const r = await api.get("/api/admin/notifications");
      setData(r.data.data);
      setSaved(JSON.stringify(r.data.data));
      setTestEvent((t) => t || OTP_KEY);
    } catch (e) { toast.error(errMsg(e)); }
  }, []);

  const loadLog = useCallback(async () => {
    try {
      const q = new URLSearchParams({ page: String(page), limit: "10" });
      if (filter !== "ALL") q.set("status", filter);
      const r = await api.get(`/api/admin/notifications/log?${q}`);
      setLog(r.data.data.items);
      setPages(r.data.data.pagination.pages);
    } catch { /* log is optional */ }
  }, [page, filter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadLog(); }, [loadLog]);

  if (!data) return <div className="space-y-4 p-6"><Skeleton className="h-40" /><Skeleton className="h-80" /></div>;
  const dirty = JSON.stringify(data) !== saved;
  const goTab = (key: string) => setParams({ tab: key }, { replace: true });

  const otp = data.events.find((e) => e.key === OTP_KEY)!;
  const orderEvents = data.events.filter((e) => e.key !== OTP_KEY);
  const setEv = (key: string, patch: Partial<Ev>) => setData({ ...data, events: data.events.map((e) => (e.key === key ? { ...e, ...patch } : e)) });
  const setAllOrders = (email: boolean, sms: boolean) => setData({ ...data, events: data.events.map((e) => (e.key === OTP_KEY ? e : { ...e, email, sms })) });

  const save = async () => {
    setBusy("save");
    try {
      const r = await api.put("/api/admin/notifications", {
        msg91Enabled: data.msg91Enabled,
        msg91AuthKey: data.msg91AuthKey,
        countryCode: data.countryCode,
        authMethods: data.authMethods,
        smtp: data.smtp,
        events: Object.fromEntries(data.events.map((e) => [e.key, { email: e.email, sms: e.sms, templateId: e.templateId }])),
      });
      setData(r.data.data);
      setSaved(JSON.stringify(r.data.data));
      toast.success("Saved");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const sendTest = async () => {
    setBusy("test");
    try {
      const r = await api.post("/api/admin/notifications/test-sms", { event: testEvent, phone: testPhone });
      toast.success(`Test SMS sent to ${r.data.data.to}`);
      loadLog();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const sendTestMail = async () => {
    setBusy("testmail");
    try {
      const r = await api.post("/api/admin/notifications/test-email", { to: testMail });
      toast.success(`Test email sent to ${r.data.data.to}`);
      loadLog();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };
  const setSmtp = (patch: Partial<Smtp>) => setData({ ...data, smtp: { ...data.smtp, ...patch } });

  const retryOne = async (id: string) => {
    setBusy(id);
    try { await api.post(`/api/admin/notifications/log/${id}/retry`); toast.success("Sent"); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(""); loadLog(); }
  };
  const retryAll = async () => {
    setBusy("retry-all");
    try {
      const r = await api.post("/api/admin/notifications/retry-failed");
      toast.success(r.data.message || "Done");
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(""); loadLog(); }
  };

  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("Copied"));

  const needsPhone = data.authMethods !== "EMAIL";
  const smsReady = data.msg91Enabled && !!data.msg91AuthKey;
  const steps = [
    { ok: true, text: `Sign-in method: ${data.authMethods === "EMAIL" ? "Email" : data.authMethods === "PHONE" ? "Mobile number" : "Email and Mobile number"}` },
    { ok: otp.email || otp.sms, text: "The verification code has a place to go (Email or SMS)" },
    ...(needsPhone || otp.sms
      ? [
        { ok: otp.sms, text: "The code is set to SMS" , fix: "login" },
        { ok: smsReady, text: "MSG91 is switched on and the Auth key is saved", fix: "sms" },
        { ok: !!otp.templateId, text: "The OTP template ID is entered below", fix: "login" },
      ]
      : []),
  ];
  const allGood = steps.every((s) => s.ok);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 pb-28 sm:p-6 sm:pb-28">
      <div>
        <h1 className="text-2xl font-semibold">Login, OTP &amp; Notifications</h1>
        <p className="text-sm text-muted-foreground">Everything about how your customers log in and how they hear from you, by Email, SMS (MSG91) or both.</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-4" role="tablist" aria-label="Sections">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => goTab(t.key)}
            className={`rounded-lg border-2 p-3 text-left transition ${tab === t.key ? "border-primary bg-primary/5" : "border-transparent bg-muted/40 hover:bg-muted"}`}>
            <p className="text-sm font-semibold">{t.label}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.hint}</p>
          </button>
        ))}
      </div>

      {/* ───────────── 1. LOGIN & REGISTER ───────────── */}
      {tab === "login" && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">A. How do customers log in and register?</CardTitle>
              <CardDescription>This is what the store page <b>/auth</b> (Sign In and Register) offers.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Sign-in method">
                {([
                  { key: "EMAIL", title: "Email and password", text: "Customer registers and logs in with email + password.", on: "border-blue-600 bg-blue-50" },
                  { key: "PHONE", title: "Mobile number + SMS code", text: "Customer logs in with mobile number and an SMS code. No password. A new number gets an account automatically.", on: "border-green-600 bg-green-50" },
                  { key: "BOTH", title: "Both", text: "Customer picks Email or Mobile number on the page.", on: "border-purple-600 bg-purple-50" },
                ] as const).map((o) => (
                  <button key={o.key} type="button" role="radio" aria-checked={data.authMethods === o.key} disabled={!canUpdate}
                    onClick={() => setData({ ...data, authMethods: o.key })}
                    className={`rounded-lg border-2 p-3 text-left transition disabled:opacity-60 ${data.authMethods === o.key ? o.on : "border-transparent bg-muted/40 hover:bg-muted"}`}>
                    <p className="text-sm font-semibold">{o.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{o.text}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">B. Where is the verification code (OTP) sent?</CardTitle>
              <CardDescription>The 6-digit code a customer types to finish registering or to log in with a mobile number.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ChannelPicker ev={otp} disabled={!canUpdate} onChange={(c) => setEv(OTP_KEY, { email: c.email, sms: c.sms })} />
              {otp.sms && (
                <div className="grid gap-3 rounded-md bg-muted/50 p-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="tpl-otp" className="text-xs">MSG91 template ID for the OTP SMS <span className="text-red-500">*</span></Label>
                    <Input id="tpl-otp" value={otp.templateId} disabled={!canUpdate} placeholder="e.g. 65f1a2b3c4d5e6f7a8b9c0d1" onChange={(ev) => setEv(OTP_KEY, { templateId: ev.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">SMS text to register in MSG91</Label>
                    <div className="flex items-start gap-1">
                      <p className="flex-1 rounded border bg-background p-2 text-xs">{otp.sample}</p>
                      <Button type="button" variant="ghost" size="icon" aria-label="Copy text" onClick={() => copy(otp.sample)}><Copy className="h-4 w-4" /></Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Variable: ##otp##</p>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Mobile-number login always sends its code by <b>SMS</b>, so choose SMS or Email + SMS if you use it.
                Only the ways you choose are used: SMS means no email is sent, Email means no SMS is sent.
              </p>
            </CardContent>
          </Card>

          <Card className={allGood ? "border-green-300" : "border-amber-300"}>
            <CardHeader>
              <CardTitle className="text-base">{allGood ? "Ready: your login setup is complete" : "Still to do before it works"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {steps.map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  {s.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" /> : <Circle className="h-4 w-4 shrink-0 text-amber-500" />}
                  <span className={s.ok ? "" : "font-medium"}>{s.text}</span>
                  {!s.ok && "fix" in s && s.fix === "sms" && <Button size="sm" variant="outline" onClick={() => goTab("sms")}>Open step 3</Button>}
                </div>
              ))}
              <p className="pt-2 text-sm text-muted-foreground">
                On the store, customers will see:{" "}
                <b>{data.authMethods === "EMAIL" ? "Email and password only" : data.authMethods === "PHONE" ? "Mobile number + SMS code only" : "a choice of Email or Mobile number"}</b>.
              </p>
            </CardContent>
          </Card>
        </>
      )}

      {/* ───────────── 2. ORDER MESSAGES ───────────── */}
      {tab === "orders" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">How should each order message be sent?</CardTitle>
            <CardDescription>Pick one for each message: Off, Email only, SMS only, or Email + SMS. Only the chosen ways are used.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canUpdate && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">Set all messages to:</span>
                {CHANNELS.filter((c) => c.key !== "none").map((c) => {
                  const active = orderEvents.every((e) => e.email === c.email && e.sms === c.sms);
                  return (
                    <button key={c.key} type="button" onClick={() => setAllOrders(c.email, c.sms)}
                      className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${active ? c.on : "border bg-background hover:bg-muted"}`}>
                      All {c.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="divide-y rounded-md border">
              {orderEvents.map((e) => (
                <div key={e.key} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-medium"><span className={`h-2.5 w-2.5 rounded-full ${channelOf(e).dot}`} />{e.label}</p>
                      <p className="text-xs text-muted-foreground">{e.description}</p>
                    </div>
                    <ChannelPicker ev={e} disabled={!canUpdate} onChange={(c) => setEv(e.key, { email: c.email, sms: c.sms })} />
                  </div>
                  {!e.email && !e.sms && <p className="text-xs text-amber-600">Nothing is sent for this message.</p>}
                  {e.sms && (
                    <div className="grid gap-3 rounded-md bg-muted/50 p-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor={`tpl-${e.key}`} className="text-xs">MSG91 template ID <span className="text-red-500">*</span></Label>
                        <Input id={`tpl-${e.key}`} value={e.templateId} disabled={!canUpdate} placeholder="e.g. 65f1a2b3c4d5e6f7a8b9c0d1" onChange={(ev) => setEv(e.key, { templateId: ev.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">SMS text to register in MSG91</Label>
                        <div className="flex items-start gap-1">
                          <p className="flex-1 rounded border bg-background p-2 text-xs">{e.sample}</p>
                          <Button type="button" variant="ghost" size="icon" aria-label="Copy text" onClick={() => copy(e.sample)}><Copy className="h-4 w-4" /></Button>
                        </div>
                        <p className="text-xs text-muted-foreground">Variables: {e.vars.map((v) => `##${v}##`).join(", ")}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              The customer's phone number is taken from the order's delivery address, or from their account. Password reset and alerts to you stay on email.
              SMS also needs MSG91 set up in step 3.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ───────────── 3. MSG91 ───────────── */}
      {tab === "sms" && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                Email setup (your email server)
                <Badge variant={data.smtp.source === "none" ? "destructive" : "secondary"}>
                  {data.smtp.source === "admin" ? "Using the details saved here" : data.smtp.source === "env" ? "Using the server's .env file" : "Not set up"}
                </Badge>
              </CardTitle>
              <CardDescription>Needed for any email: order mails, verification codes, password reset. Saved here, in your database.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="smtp-host">Email server (SMTP host)</Label>
                  <Input id="smtp-host" value={data.smtp.host} disabled={!canUpdate} placeholder="smtp.gmail.com" onChange={(e) => setSmtp({ host: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="smtp-port">Port</Label>
                  <Input id="smtp-port" type="number" value={data.smtp.port} disabled={!canUpdate} onChange={(e) => {
                    const port = Number(e.target.value);
                    setSmtp({ port, secure: port === 465 ? true : port === 587 ? false : data.smtp.secure });
                  }} />
                  <p className="text-xs text-muted-foreground">587 is the usual one. 465 uses a secure connection from the start.</p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="smtp-user">Username</Label>
                  <Input id="smtp-user" autoComplete="off" value={data.smtp.user} disabled={!canUpdate} placeholder="usually your email address" onChange={(e) => setSmtp({ user: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="smtp-pass">Password</Label>
                  <Input id="smtp-pass" type="password" autoComplete="new-password" value={data.smtp.password} disabled={!canUpdate} onChange={(e) => setSmtp({ password: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="smtp-fn">Sender name shown to customers</Label>
                  <Input id="smtp-fn" value={data.smtp.fromName} disabled={!canUpdate} placeholder="Your store name" onChange={(e) => setSmtp({ fromName: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="smtp-fe">Sender email address</Label>
                  <Input id="smtp-fe" type="email" value={data.smtp.fromEmail} disabled={!canUpdate} placeholder="orders@yourstore.com" onChange={(e) => setSmtp({ fromEmail: e.target.value })} />
                  <p className="text-xs text-muted-foreground">Leave empty to use the username. Most servers only allow an address of your own domain.</p>
                </div>
              </div>
              <div className="rounded-md bg-muted p-3 text-xs leading-relaxed">
                <p className="font-medium">Where do I get these?</p>
                <ul className="ml-4 list-disc space-y-0.5">
                  <li><b>Gmail / Google Workspace:</b> host smtp.gmail.com, port 587, username = your Gmail address, password = an <a className="underline" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">App password</a> (not your normal password; needs 2-step verification on).</li>
                  <li><b>Your hosting or domain email:</b> the host, port, username and password are in your hosting panel under Email accounts, "Connect devices" or "Mail client settings".</li>
                  <li><b>Email services</b> (Brevo, Amazon SES, SendGrid...): create SMTP credentials in their dashboard; they show the host, port, username and password.</li>
                </ul>
                <p className="mt-1">Clear the Email server box and save to go back to the server's .env file.</p>
              </div>
              {canUpdate && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-4">
                  <div className="space-y-1">
                    <Label htmlFor="test-mail" className="text-xs">Send a test email to</Label>
                    <Input id="test-mail" type="email" placeholder="you@example.com" value={testMail} onChange={(e) => setTestMail(e.target.value)} className="w-64" />
                  </div>
                  <Button variant="outline" onClick={sendTestMail} disabled={!!busy || dirty || !testMail}>
                    {busy === "testmail" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send test email
                  </Button>
                  {dirty && <span className="text-xs text-amber-600">Save your changes first</span>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">MSG91 (SMS) setup</CardTitle>
              <CardDescription>Needed for any SMS, both for login codes and order messages.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">Use MSG91 for SMS</p>
                  <p className="text-xs text-muted-foreground">When off, no SMS is sent even if chosen elsewhere.</p>
                </div>
                <Switch checked={data.msg91Enabled} onCheckedChange={(v) => setData({ ...data, msg91Enabled: v })} disabled={!canUpdate} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="msg-key">Auth key</Label>
                  <Input id="msg-key" type="password" autoComplete="off" value={data.msg91AuthKey} disabled={!canUpdate}
                    onChange={(e) => setData({ ...data, msg91AuthKey: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="msg-cc">Country code</Label>
                  <Input id="msg-cc" value={data.countryCode} disabled={!canUpdate} onChange={(e) => setData({ ...data, countryCode: e.target.value })} />
                  <p className="text-xs text-muted-foreground">Added to 10-digit mobile numbers. India = 91.</p>
                </div>
              </div>
              <div className="rounded-md bg-muted p-3 text-xs leading-relaxed">
                <p className="font-medium">Where do I get these?</p>
                <ol className="ml-4 list-decimal space-y-0.5">
                  <li>Log in at <a className="underline" href="https://control.msg91.com" target="_blank" rel="noreferrer">control.msg91.com</a>. Your <b>Auth key</b> is under your profile (Authkey).</li>
                  <li>In India every SMS text must be approved first (DLT). In MSG91 open <b>SMS, Templates</b> and create a <b>Flow</b> template for each message you want by SMS. MSG91 helps with DLT approval.</li>
                  <li>Use the suggested text shown in step 1 (OTP) and step 2 (order messages), with the same ##variables##. After approval, copy the <b>Template ID</b> into the matching box.</li>
                </ol>
              </div>
            </CardContent>
          </Card>

          {canUpdate && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Send a test SMS</CardTitle>
                <CardDescription>Sends one real SMS using the saved settings, so save first. It uses MSG91 credit.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Message</Label>
                  <Select value={testEvent} onValueChange={setTestEvent}>
                    <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
                    <SelectContent>{data.events.map((e) => <SelectItem key={e.key} value={e.key}>{e.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="test-phone" className="text-xs">Mobile number</Label>
                  <Input id="test-phone" inputMode="tel" placeholder="98XXXXXXXX" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} className="w-48" />
                </div>
                <Button variant="outline" onClick={sendTest} disabled={!!busy || dirty || !testPhone}>
                  {busy === "test" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send test
                </Button>
                {dirty && <span className="text-xs text-amber-600">Save your changes first</span>}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* ───────────── 4. LOG ───────────── */}
      {tab === "log" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sent messages</CardTitle>
            <CardDescription>What was sent, skipped or failed, and why. A failed message is tried again by itself 2, 10 and 30 minutes later (4 tries in all). You can also retry it yourself.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
            <Select value={filter} onValueChange={(v) => { setFilter(v); setPage(1); }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value="SENT">Sent</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
                <SelectItem value="SKIPPED">Skipped</SelectItem>
              </SelectContent>
            </Select>
            {canUpdate && (
              <Button variant="outline" onClick={retryAll} disabled={!!busy}>
                {busy === "retry-all" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Retry all failed
              </Button>
            )}
            </div>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs">
                  <tr><th className="p-2">When</th><th className="p-2">Message</th><th className="p-2">Via</th><th className="p-2">To</th><th className="p-2">Result</th><th className="p-2" /></tr>
                </thead>
                <tbody>
                  {log.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Nothing yet.</td></tr>}
                  {log.map((l) => (
                    <tr key={l.id} className="border-t align-top">
                      <td className="whitespace-nowrap p-2 text-xs">{new Date(l.createdAt).toLocaleString("en-IN")}</td>
                      <td className="p-2">{data.events.find((e) => e.key === l.event)?.label || l.event}</td>
                      <td className="p-2">{l.channel === "SMS" ? "SMS" : "Email"}</td>
                      <td className="max-w-[180px] truncate p-2 text-xs">{l.recipient}</td>
                      <td className="p-2">
                        <Badge variant={l.status === "FAILED" ? "destructive" : l.status === "SENT" ? "default" : "secondary"}>{l.status === "SENT" ? "Sent" : l.status === "FAILED" ? "Failed" : "Skipped"}</Badge>
                        {l.error && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{l.error}</p>}
                        {l.status === "FAILED" && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Tried {l.attempts} time{l.attempts > 1 ? "s" : ""}.{" "}
                            {l.nextRetryAt ? `Next automatic try ${new Date(l.nextRetryAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.` : "No more automatic tries."}
                          </p>
                        )}
                      </td>
                      <td className="p-2 text-right">
                        {canUpdate && l.canRetry && (
                          <Button size="sm" variant="outline" onClick={() => retryOne(l.id)} disabled={!!busy}>
                            {busy === l.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Retry"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="flex items-center justify-end gap-2 text-sm">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span>{page} / {pages}</span>
                <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* One Save for steps 1 to 3 */}
      {canUpdate && tab !== "log" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-1 sm:px-6">
            <span className={`text-sm ${dirty ? "font-medium text-amber-600" : "text-muted-foreground"}`}>
              {dirty ? "You have unsaved changes" : "All changes saved"}
            </span>
            <Button onClick={save} disabled={!dirty || !!busy}>
              {busy === "save" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
