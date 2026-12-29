import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, FileText, Loader2, MapPin, Truck, XCircle } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { usePermission } from "@/hooks/usePermission";

export type ExtCourier = { provider: string | null; waybill?: string | null; status?: string | null; trackUrl?: string | null };
type Event = { status: string; location: string; time: string | null };

const NAMES: Record<string, string> = { BLUEDART: "Blue Dart", DTDC: "DTDC", SHADOWFAX: "Shadowfax" };
const errMsg = (e: any) => e?.response?.data?.message || e?.message || "Something went wrong";

interface Props {
  orderId: string;
  orderStatus: string;
  ext?: ExtCourier;
  /** true when Shiprocket or Delhivery already holds a live shipment for this order */
  otherCourierActive: boolean;
  onChanged: () => void;
}

export function ExtraCourierCard({ orderId, orderStatus, ext, otherCourierActive, onChanged }: Props) {
  const { canUpdate } = usePermission("orders");
  const [enabled, setEnabled] = useState<{ provider: string; label: string }[]>([]);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState("");
  const [events, setEvents] = useState<Event[] | null>(null);

  const active = !!ext?.provider && !!ext.waybill && ext.status !== "CANCELLED";
  const cancelled = !!ext?.provider && !!ext.waybill && ext.status === "CANCELLED";

  useEffect(() => {
    if (active || otherCourierActive || orderStatus === "CANCELLED") return;
    api.get("/api/admin/couriers/enabled")
      .then((r) => {
        const list = r.data.data.couriers || [];
        setEnabled(list);
        setChoice((c) => c || list[0]?.provider || "");
      })
      .catch(() => setEnabled([]));
  }, [active, otherCourierActive, orderStatus]);

  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    try { await fn(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };

  const book = () => run("book", async () => {
    const r = await api.post(`/api/admin/couriers/orders/${orderId}/book`, { provider: choice });
    toast.success(r.data.message || "Shipment booked");
    onChanged();
  });
  const track = () => run("track", async () => {
    const r = await api.get(`/api/admin/couriers/orders/${orderId}/tracking`);
    setEvents(r.data.data.events || []);
    if (!r.data.data.events?.length) toast.info(r.data.data.status || "No scan updates yet");
    onChanged();
  });
  const cancel = () => run("cancel", async () => {
    if (!window.confirm("Cancel this shipment at the courier?")) return;
    await api.post(`/api/admin/couriers/orders/${orderId}/cancel`);
    toast.success("Shipment cancelled");
    onChanged();
  });
  const label = () => run("label", async () => {
    const r = await api.get(`/api/admin/couriers/orders/${orderId}/label/download`, { responseType: "blob" });
    const url = URL.createObjectURL(r.data);
    window.open(url, "_blank");
  }).catch(() => undefined);

  const bookable = !otherCourierActive && orderStatus !== "CANCELLED" && enabled.length > 0 && canUpdate;
  if (!active && !cancelled && !bookable) return null;

  const name = ext?.provider ? NAMES[ext.provider] || ext.provider : "";

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Truck className="h-4 w-4" /> {active || cancelled ? `${name} shipment` : "Book with Blue Dart / DTDC / Shadowfax"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {(active || cancelled) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Waybill / tracking number {cancelled && "(cancelled)"}</p>
              <p className="font-mono text-lg font-semibold">{ext?.waybill}</p>
              {ext?.status && <Badge variant={cancelled ? "destructive" : "secondary"} className="mt-1">{ext.status}</Badge>}
            </div>
            {active && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={track} disabled={!!busy}>
                  {busy === "track" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MapPin className="mr-2 h-4 w-4" />}Track live
                </Button>
                {ext?.trackUrl && (
                  <Button size="sm" variant="outline" asChild>
                    <a href={ext.trackUrl} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Courier site</a>
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={label} disabled={!!busy}><FileText className="mr-2 h-4 w-4" />Label</Button>
                {canUpdate && (
                  <Button size="sm" variant="outline" onClick={cancel} disabled={!!busy}>
                    {busy === "cancel" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}Cancel shipment
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {events && events.length > 0 && (
          <ol className="space-y-2 border-l pl-4 text-sm">
            {events.slice(0, 15).map((e, i) => (
              <li key={i}>
                <p className="font-medium">{e.status}</p>
                <p className="text-xs text-muted-foreground">{[e.location, e.time && new Date(e.time).toString() !== "Invalid Date" ? new Date(e.time).toLocaleString("en-IN") : e.time].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ol>
        )}

        {bookable && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
              aria-label="Courier"
            >
              {enabled.map((c) => <option key={c.provider} value={c.provider}>{c.label}</option>)}
            </select>
            <Button size="sm" onClick={book} disabled={!choice || !!busy}>
              {busy === "book" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {cancelled ? "Book again" : "Book shipment"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
