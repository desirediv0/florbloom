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
import { AlertTriangle, CheckCircle2, Link2, Loader2, RefreshCw, Unlink } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { usePermission } from "@/hooks/usePermission";

type Info = {
  clientId: string;
  clientSecret: string;
  hasSecret: boolean;
  environment: "sandbox" | "production";
  connected: boolean;
  companyName: string | null;
  incomeAccountId: string;
  depositAccountId: string;
  autoSync: boolean;
  connectedAt: string | null;
  refreshExpiresAt: string | null;
  lastError: string | null;
  redirectUri: string;
  ready: boolean;
  stats: { SYNCED: number; FAILED: number; PENDING: number };
};
type Account = { Id: string; Name: string };
type SyncRow = {
  id: string;
  orderId: string;
  orderNumber: string | null;
  status: "SYNCED" | "FAILED" | "PENDING";
  qbDocNumber: string | null;
  qbRefundId: string | null;
  attempts: number;
  lastError: string | null;
  updatedAt: string;
};

const errMsg = (e: any) => e?.response?.data?.message || e?.message || "Something went wrong";
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString("en-IN") : "-");

export default function QuickBooksPage() {
  const { canUpdate } = usePermission("settings");
  const [params, setParams] = useSearchParams();
  const [info, setInfo] = useState<Info | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [income, setIncome] = useState<Account[]>([]);
  const [deposit, setDeposit] = useState<Account[]>([]);
  const [incomeId, setIncomeId] = useState("");
  const [depositId, setDepositId] = useState("");
  const [autoSync, setAutoSync] = useState(true);
  const [busy, setBusy] = useState("");
  const [rows, setRows] = useState<SyncRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [filter, setFilter] = useState("ALL");
  const [since, setSince] = useState("");

  const applyInfo = (d: Info) => {
    setInfo(d);
    setClientId(d.clientId);
    setClientSecret(d.clientSecret);
    setEnvironment(d.environment);
    setIncomeId(d.incomeAccountId);
    setDepositId(d.depositAccountId);
    setAutoSync(d.autoSync);
  };

  const loadAccounts = useCallback(async () => {
    try {
      const r = await api.get("/api/admin/quickbooks/accounts");
      setIncome(r.data.data.income);
      setDeposit(r.data.data.deposit);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }, []);

  const load = useCallback(async () => {
    const r = await api.get("/api/admin/quickbooks");
    applyInfo(r.data.data);
    return r.data.data as Info;
  }, []);

  const loadRows = useCallback(async () => {
    try {
      const q = new URLSearchParams({ page: String(page), limit: "10" });
      if (filter !== "ALL") q.set("status", filter);
      const r = await api.get(`/api/admin/quickbooks/syncs?${q}`);
      setRows(r.data.data.items);
      setPages(r.data.data.pagination.pages);
    } catch {
      /* table stays empty */
    }
  }, [page, filter]);

  useEffect(() => {
    load()
      .then(async (d) => {
        if (d.connected) await loadAccounts();
      })
      .catch((e) => toast.error(errMsg(e)));
  }, [load, loadAccounts]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  // Coming back from QuickBooks
  useEffect(() => {
    if (params.get("connected")) {
      toast.success("QuickBooks connected. Now choose the two accounts below.");
      load().then(() => loadAccounts());
    } else if (params.get("error")) {
      toast.error(`QuickBooks: ${params.get("error")}`);
    } else return;
    setParams({}, { replace: true });
  }, [params, setParams, load, loadAccounts]);

  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    try {
      await fn();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy("");
    }
  };

  const saveKeys = () =>
    run("keys", async () => {
      const r = await api.put("/api/admin/quickbooks", { clientId, clientSecret, environment });
      applyInfo({ ...info!, ...r.data.data });
      toast.success("Saved");
      await load();
    });

  const connect = () =>
    run("connect", async () => {
      const r = await api.post("/api/admin/quickbooks/connect");
      window.location.href = r.data.data.url;
    });

  const disconnect = () =>
    run("disconnect", async () => {
      if (!window.confirm("Disconnect QuickBooks? Orders will stop syncing until you connect again.")) return;
      await api.post("/api/admin/quickbooks/disconnect");
      setIncome([]);
      setDeposit([]);
      await load();
      toast.success("Disconnected");
    });

  const saveSetup = () =>
    run("setup", async () => {
      await api.put("/api/admin/quickbooks", { incomeAccountId: incomeId, depositAccountId: depositId, autoSync });
      await load();
      toast.success("Saved");
    });

  const test = () =>
    run("test", async () => {
      const r = await api.post("/api/admin/quickbooks/test");
      toast.success(`Working. Company: ${r.data.data.companyName}`);
      await load();
    });

  const retry = (orderId: string) =>
    run(orderId, async () => {
      const r = await api.post(`/api/admin/quickbooks/syncs/${orderId}/retry`);
      toast.success(r.data.message || "Done");
      await Promise.all([loadRows(), load()]);
    }).finally(() => loadRows());

  const syncAll = () =>
    run("all", async () => {
      const r = await api.post("/api/admin/quickbooks/sync-all", since ? { since } : {});
      toast.success(r.data.message);
      await Promise.all([loadRows(), load()]);
    });

  if (!info) return <div className="space-y-4 p-6"><Skeleton className="h-40" /><Skeleton className="h-60" /></div>;

  const live = environment === "production";
  const dirty = clientId !== info.clientId || clientSecret !== info.clientSecret || environment !== info.environment;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold">QuickBooks</h1>
        <p className="text-sm text-muted-foreground">
          Every paid order is sent to QuickBooks Online as a Sales Receipt, and refunds as a Refund Receipt.
        </p>
      </div>

      {info.lastError && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span>{info.lastError}</span>
        </div>
      )}

      {/* 1. Keys */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            1. App keys
            {info.connected && <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" />Connected</Badge>}
          </CardTitle>
          <CardDescription>Created once in the Intuit Developer account (developer.intuit.com).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select value={environment} onValueChange={(v: "sandbox" | "production") => setEnvironment(v)} disabled={!canUpdate}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="sandbox">Test (Sandbox company)</SelectItem>
                <SelectItem value="production">Live (real company)</SelectItem>
              </SelectContent>
            </Select>
            {live && <p className="text-xs text-amber-600">Live mode writes real accounting entries. Use the Production keys.</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="qb-id">Client ID</Label>
              <Input id="qb-id" value={clientId} onChange={(e) => setClientId(e.target.value)} disabled={!canUpdate} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="qb-secret">Client Secret</Label>
              <Input id="qb-secret" type="password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} disabled={!canUpdate} />
            </div>
          </div>
          <div className="rounded-md bg-muted p-3 text-xs leading-relaxed">
            <p className="font-medium">Where do I get these?</p>
            <ol className="ml-4 list-decimal space-y-0.5">
              <li>Sign in at developer.intuit.com and create an app (scope: Accounting).</li>
              <li>Open the app, Keys &amp; credentials. Copy the {live ? "Production" : "Development"} Client ID and Secret.</li>
              <li>Under Redirect URIs, add exactly this address, then save:</li>
            </ol>
            <code className="mt-1 block break-all rounded bg-background px-2 py-1">{info.redirectUri}</code>
            <p className="mt-1 text-muted-foreground">Live mode needs the https address of your server in the BASE_URL setting.</p>
          </div>
          {canUpdate && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={saveKeys} disabled={!dirty || !!busy}>
                {busy === "keys" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save keys
              </Button>
              {info.connected ? (
                <Button variant="outline" onClick={disconnect} disabled={!!busy}><Unlink className="mr-2 h-4 w-4" />Disconnect</Button>
              ) : (
                <Button variant="secondary" onClick={connect} disabled={!info.hasSecret || dirty || !!busy}>
                  {busy === "connect" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
                  Connect to QuickBooks
                </Button>
              )}
            </div>
          )}
          {dirty && info.connected && (
            <p className="text-xs text-amber-600">Changing the mode or Client ID disconnects QuickBooks and clears the sync log.</p>
          )}
          {info.connected && (
            <p className="text-xs text-muted-foreground">
              Company: <b>{info.companyName || "-"}</b> · connected {fmt(info.connectedAt)} · login valid until {fmt(info.refreshExpiresAt)} (renews itself while orders sync)
            </p>
          )}
        </CardContent>
      </Card>

      {/* 2. Setup */}
      {info.connected && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">2. Accounts</CardTitle>
            <CardDescription>Where the sales should be recorded in your QuickBooks books.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Income account (sales)</Label>
                <Select value={incomeId} onValueChange={setIncomeId} disabled={!canUpdate}>
                  <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                  <SelectContent>{income.map((a) => <SelectItem key={a.Id} value={a.Id}>{a.Name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Deposit account (money received)</Label>
                <Select value={depositId} onValueChange={setDepositId} disabled={!canUpdate}>
                  <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                  <SelectContent>{deposit.map((a) => <SelectItem key={a.Id} value={a.Id}>{a.Name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <p className="text-sm font-medium">Send orders automatically</p>
                <p className="text-xs text-muted-foreground">Off means nothing is sent until you press Sync below.</p>
              </div>
              <Switch checked={autoSync} onCheckedChange={setAutoSync} disabled={!canUpdate} />
            </div>
            {canUpdate && (
              <div className="flex flex-wrap gap-2">
                <Button onClick={saveSetup} disabled={!incomeId || !depositId || !!busy}>
                  {busy === "setup" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
                </Button>
                <Button variant="outline" onClick={test} disabled={!!busy}>Test connection</Button>
              </div>
            )}
            <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
              <li>Online payments (Razorpay, Paytm, PhonePe) are sent once the order is paid.</li>
              <li>Cash on delivery orders are sent when the order is marked Delivered.</li>
              <li>Cancelled orders are never sent. Refunded orders create a Refund Receipt.</li>
              <li>Shipping, COD charge, tax and coupon discount appear as their own lines.</li>
            </ul>
          </CardContent>
        </Card>
      )}

      {/* 3. Log */}
      {info.ready && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">3. Sync log</CardTitle>
            <CardDescription>
              Sent: {info.stats.SYNCED} · Failed: {info.stats.FAILED} · Waiting: {info.stats.PENDING}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-2">
              <Select value={filter} onValueChange={(v) => { setFilter(v); setPage(1); }}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="SYNCED">Sent</SelectItem>
                  <SelectItem value="FAILED">Failed</SelectItem>
                  <SelectItem value="PENDING">Waiting</SelectItem>
                </SelectContent>
              </Select>
              {canUpdate && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">Also send older paid orders since</Label>
                    <Input type="date" value={since} onChange={(e) => setSince(e.target.value)} className="w-44" />
                  </div>
                  <Button variant="outline" onClick={syncAll} disabled={!!busy}>
                    {busy === "all" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                    Sync now
                  </Button>
                </>
              )}
            </div>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs">
                  <tr>
                    <th className="p-2">Order</th><th className="p-2">Status</th><th className="p-2">QuickBooks #</th>
                    <th className="p-2">Updated</th><th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Nothing here yet.</td></tr>
                  )}
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t align-top">
                      <td className="p-2 font-medium">{r.orderNumber}</td>
                      <td className="p-2">
                        <Badge variant={r.status === "FAILED" ? "destructive" : r.status === "SYNCED" ? "default" : "secondary"}>
                          {r.status === "SYNCED" ? (r.qbRefundId ? "Refunded" : "Sent") : r.status === "FAILED" ? "Failed" : "Waiting"}
                        </Badge>
                        {r.lastError && <p className="mt-1 max-w-xs text-xs text-destructive">{r.lastError}</p>}
                      </td>
                      <td className="p-2">{r.qbDocNumber || "-"}</td>
                      <td className="p-2 whitespace-nowrap text-xs">{fmt(r.updatedAt)}</td>
                      <td className="p-2 text-right">
                        {canUpdate && r.status !== "SYNCED" && (
                          <Button size="sm" variant="outline" onClick={() => retry(r.orderId)} disabled={!!busy}>
                            {busy === r.orderId ? <Loader2 className="h-4 w-4 animate-spin" /> : "Retry"}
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
    </div>
  );
}
