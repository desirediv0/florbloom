import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, CheckCircle2, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { usePermission } from "@/hooks/usePermission";

type Field = { key: string; label: string; secret: boolean; required: boolean; help?: string; default?: string };
type Courier = {
  provider: string; label: string; website: string; help: string;
  guide: { steps: string[]; links: { label: string; url: string }[] };
  fields: Field[]; pickupFields: { key: string; label: string }[];
  values: Record<string, string>;
  isEnabled: boolean; environment: "test" | "live"; bookingMode: "AUTO" | "MANUAL";
  defaultLength: number; defaultBreadth: number; defaultHeight: number; defaultWeight: number;
  webhookSecret: string; canLabel: boolean; configured: boolean; missing: string[];
};

const errMsg = (e: any) => e?.response?.data?.message || e?.message || "Something went wrong";
const BASIC_NAMES: Record<string, string> = { SHIPROCKET: "Shiprocket", DELHIVERY: "Delhivery" };

function CourierForm({ courier, onSaved, canUpdate }: { courier: Courier; onSaved: () => void; canUpdate: boolean }) {
  const [c, setC] = useState<Courier>(courier);
  const [busy, setBusy] = useState("");
  useEffect(() => setC(courier), [courier]);

  const setVal = (key: string, v: string) => setC((p) => ({ ...p, values: { ...p.values, [key]: v } }));
  const webhookUrl = `${(api.defaults.baseURL || window.location.origin).replace(/\/$/, "")}/api/webhooks/couriers/${c.provider}?secret=${c.webhookSecret}`;

  const save = async () => {
    setBusy("save");
    try {
      await api.put(`/api/admin/couriers/settings/${c.provider}`, {
        values: c.values, isEnabled: c.isEnabled, environment: c.environment, bookingMode: c.bookingMode,
        defaultLength: c.defaultLength, defaultBreadth: c.defaultBreadth, defaultHeight: c.defaultHeight, defaultWeight: c.defaultWeight,
      });
      toast.success(`${c.label} saved`);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const test = async () => {
    setBusy("test");
    try {
      const r = await api.post(`/api/admin/couriers/settings/${c.provider}/test`);
      toast.success(r.data.data.message);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const num = (key: "defaultLength" | "defaultBreadth" | "defaultHeight" | "defaultWeight", label: string, step = "1") => (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input type="number" min="0.1" step={step} value={c[key]} disabled={!canUpdate}
        onChange={(e) => setC({ ...c, [key]: Number(e.target.value) })} />
    </div>
  );

  return (
    <div className="space-y-6">
      <Card className="border-blue-200 bg-blue-50/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Before you start: how to get {c.label} access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ol className="ml-5 list-decimal space-y-1.5">
            {c.guide.steps.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
          <div className="flex flex-wrap gap-3">
            {c.guide.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="text-blue-700 underline underline-offset-2">{l.label}</a>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Keys and API details are given only by {c.label} to its business customers, so no public sign-up link exists for them.</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium">
                Use {c.label}
                {c.isEnabled && c.configured && <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" />On</Badge>}
              </p>
              <p className="text-xs text-muted-foreground">When off, {c.label} is not offered on orders.</p>
            </div>
            <Switch checked={c.isEnabled} onCheckedChange={(v) => setC({ ...c, isEnabled: v })} disabled={!canUpdate} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Mode</Label>
              <Select value={c.environment} onValueChange={(v: "test" | "live") => setC({ ...c, environment: v })} disabled={!canUpdate}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="test">Test (practice shipments)</SelectItem>
                  <SelectItem value="live">Live (real shipments)</SelectItem>
                </SelectContent>
              </Select>
              {c.environment === "live" && <p className="text-xs text-amber-600">Live books real shipments. Use the live keys.</p>}
            </div>
            <div className="space-y-2">
              <Label>Booking</Label>
              <Select value={c.bookingMode} onValueChange={(v: "AUTO" | "MANUAL") => setC({ ...c, bookingMode: v })} disabled={!canUpdate}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MANUAL">Manual (admin presses Book on the order)</SelectItem>
                  <SelectItem value="AUTO">Automatic (needs this to be the default courier)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {c.fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <Label htmlFor={`${c.provider}-${f.key}`}>{f.label}{f.required && <span className="text-destructive"> *</span>}</Label>
                <Input
                  id={`${c.provider}-${f.key}`}
                  type={f.secret ? "password" : "text"}
                  value={c.values[f.key] ?? ""}
                  placeholder={f.default}
                  autoComplete="off"
                  disabled={!canUpdate}
                  onChange={(e) => setVal(f.key, e.target.value)}
                />
                {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
              </div>
            ))}
          </div>
          <p className="rounded-md bg-muted p-3 text-xs">{c.help}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pickup address</CardTitle>
          <CardDescription>Where the courier collects parcels. If left empty, your Delhivery pickup address is used.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {c.pickupFields.map((f) => (
            <div key={f.key} className="space-y-1">
              <Label>{f.label}</Label>
              <Input value={c.values[f.key] ?? ""} disabled={!canUpdate} onChange={(e) => setVal(f.key, e.target.value)} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parcel size</CardTitle>
          <CardDescription>Used when a product has no weight of its own.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {num("defaultLength", "Length (cm)")}
          {num("defaultBreadth", "Breadth (cm)")}
          {num("defaultHeight", "Height (cm)")}
          {num("defaultWeight", "Weight (kg)", "0.1")}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live status updates (optional)</CardTitle>
          <CardDescription>Give this address to {c.label} so delivery status reaches your orders by itself. Without it, use Track live on the order.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input readOnly value={webhookUrl} className="font-mono text-xs" />
            <Button type="button" variant="outline" size="icon" aria-label="Copy"
              onClick={() => navigator.clipboard.writeText(webhookUrl).then(() => toast.success("Copied"))}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Keep this address private: it contains your secret.</p>
        </CardContent>
      </Card>

      {!c.configured && (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Still needed: {c.missing.join(", ")}</span>
        </div>
      )}

      {canUpdate && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!!busy}>
            {busy === "save" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
          </Button>
          <Button variant="outline" onClick={test} disabled={!!busy || !c.configured}>
            {busy === "test" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Test connection
          </Button>
        </div>
      )}
    </div>
  );
}

type Overview = { couriers: Courier[]; defaultCourierProvider: string };

function useOverview() {
  const [data, setData] = useState<Overview | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await api.get("/api/admin/couriers/settings");
      setData(r.data.data);
    } catch (e) { toast.error(errMsg(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { data, load, setData };
}

/** One courier (Blue Dart, DTDC or Shadowfax): guide + settings form. */
export function CourierTab({ provider, onChanged }: { provider: string; onChanged?: () => void }) {
  const { canUpdate } = usePermission("settings");
  const { data, load } = useOverview();
  if (!data) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-96" /></div>;
  const courier = data.couriers.find((c) => c.provider === provider);
  if (!courier) return null;
  return <CourierForm key={provider} courier={courier} canUpdate={canUpdate} onSaved={() => { load(); onChanged?.(); }} />;
}

/** "Which courier gets new orders" selector covering all five couriers. */
export function DefaultCourierCard({ refreshKey = 0, onNeedSetup }: { refreshKey?: number; onNeedSetup?: (provider: string) => void }) {
  const { canUpdate } = usePermission("settings");
  const { data, load, setData } = useOverview();
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (refreshKey) load(); }, [refreshKey, load]);
  if (!data) return <Skeleton className="h-28" />;

  const choose = async (provider: string) => {
    setSaving(true);
    try {
      await api.put("/api/admin/couriers/default", { provider });
      setData({ ...data, defaultCourierProvider: provider });
      toast.success("Default courier updated");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const options = [
    ...Object.keys(BASIC_NAMES).map((p) => ({ provider: p, label: BASIC_NAMES[p], ready: true })),
    ...data.couriers.map((c) => ({ provider: c.provider, label: c.label, ready: c.isEnabled && c.configured })),
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Courier for new orders</CardTitle>
        <CardDescription>This courier books new orders automatically (if its booking is set to Automatic). You can still pick another courier on each order.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Button
            key={o.provider}
            type="button"
            size="sm"
            variant={data.defaultCourierProvider === o.provider ? "default" : "outline"}
            disabled={!canUpdate || saving}
            className={o.ready ? "" : "border-dashed text-muted-foreground"}
            onClick={() => {
              if (o.ready) return choose(o.provider);
              toast.info(`${o.label} is not set up yet. Fill its details, switch it on and save.`);
              onNeedSetup?.(o.provider);
            }}
          >
            {o.label}
            {!o.ready && <span className="ml-1 text-[10px] uppercase">(set up)</span>}
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
