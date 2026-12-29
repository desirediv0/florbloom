import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { subscriptions } from "@/api/adminService";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface Visit { id: string; date: string; status: "PLANNED" | "DELIVERED" | "CANCELLED" }
interface Subscription {
  id: string; number: string; status: "ACTIVE" | "COMPLETED" | "CANCELLED"; planName: string; place: string; frequency: string; months: number;
  deliveries: number; weekday: string; time: string; name: string; phone: string; address: string; notes: string | null; amount: number;
  paidAt: string; delivered: number; visits: Visit[]; email: string; cancelNote: string | null; unused: number;
}
interface ScheduleLine { id: string; date: string; status: Visit["status"]; subscription: Subscription }
interface Schedule { today: string; from: string; to: string; visits: ScheduleLine[]; late: ScheduleLine[] }
interface Plan { id: string; name: string; description: string | null; price: number; image: string | null; position: number; isActive: boolean }
interface Setup { settings: { isOpen: boolean; startDays: number; discounts: Record<string, number> }; months: number[]; plans: Plan[]; payable: boolean }
interface SubscriberList { subscriptions: Subscription[]; total: number; page: number; pages: number }
type Run = (action: Promise<any>) => Promise<boolean>;

const SELECT = "h-10 rounded-md border border-input bg-background px-3 text-sm";
const STATUS = { ACTIVE: "Active", COMPLETED: "Finished", CANCELLED: "Cancelled" };
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const showDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const errorText = (error: any) => error?.response?.data?.message || "Something went wrong. Please try again.";

const run: Run = async (action) => {
  try {
    const res = await action;
    toast.success(res.data.message);
    return true;
  } catch (error) {
    toast.error(errorText(error));
    return false;
  }
};

const Loading = () => <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;
const Failed = ({ retry }: { retry: () => void }) => (
  <div className="py-16 text-center"><p className="mb-4 text-sm text-gray-600">This could not be loaded.</p><Button onClick={retry}>Try again</Button></div>
);

/** Asks for the new day of one delivery */
function MoveDialog({ visit, today, onClose, onDone }: { visit: { id: string; date: string } | null; today: string; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setDate(visit?.date ?? ""), [visit]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!visit || busy) return;
    setBusy(true);
    const ok = await run(subscriptions.setVisit(visit.id, { date }));
    setBusy(false);
    if (ok) { onClose(); onDone(); }
  };
  return (
    <Dialog open={!!visit} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Move this delivery</DialogTitle>
            <DialogDescription>{visit && `Planned for ${showDate(visit.date)}. The customer gets an email with the new date. The other deliveries stay as they are.`}</DialogDescription>
          </DialogHeader>
          <div className="py-5"><Label htmlFor="move-date">New date</Label><Input id="move-date" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Close</Button><Button type="submit" disabled={busy || date === visit?.date}>Move delivery</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScheduleTab({ canUpdate }: { canUpdate: boolean }) {
  const [from, setFrom] = useState("");
  const [data, setData] = useState<Schedule | null>(null);
  const [failed, setFailed] = useState(false);
  const [moving, setMoving] = useState<ScheduleLine | null>(null);
  const [saving, setSaving] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await subscriptions.schedule(from ? { from, to: addDays(from, 6) } : {});
      setData(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [from]);
  useEffect(() => { load(); }, [load]);

  if (failed) return <Failed retry={load} />;
  if (!data) return <Loading />;

  const mark = async (line: ScheduleLine, delivered: boolean) => {
    setSaving(line.id);
    if (await run(subscriptions.setVisit(line.id, { delivered }))) await load();
    setSaving("");
  };
  const row = (line: ScheduleLine, withDate = false) => {
    const s = line.subscription;
    const done = line.status === "DELIVERED";
    return (
      <li key={line.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4 text-sm">
        <div className="min-w-[240px] flex-1 space-y-1">
          {withDate && <p className="font-medium text-red-700">{showDate(line.date)}</p>}
          <p className="font-medium text-gray-900">{s.planName}, {s.time}</p>
          <p className="text-gray-700">{s.name}, {s.phone}</p>
          <p className="text-gray-700">{s.address}</p>
          {s.notes && <p className="text-gray-700">Notes: {s.notes}</p>}
          <p className="text-gray-600">{s.place} · {s.number}</p>
        </div>
        <div className="flex items-center gap-2">
          {done && <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">Delivered</span>}
          {canUpdate && !done && <Button size="sm" variant="outline" onClick={() => setMoving(line)}>Move</Button>}
          {canUpdate && <Button size="sm" variant={done ? "ghost" : "default"} disabled={saving === line.id} onClick={() => mark(line, !done)}>{done ? "Undo" : "Mark as delivered"}</Button>}
        </div>
      </li>
    );
  };
  const days = Array.from({ length: 7 }, (_, i) => addDays(data.from, i));

  return (
    <div className="space-y-6">
      {data.late.length > 0 && (
        <Card className="border-red-200">
          <CardHeader><CardTitle className="text-lg">Not marked as delivered ({data.late.length})</CardTitle><p className="text-sm text-gray-600">These days have passed. Mark them as delivered, or move them to a new day.</p></CardHeader>
          <CardContent><ul className="divide-y">{data.late.map((line) => row(line, true))}</ul></CardContent>
        </Card>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Button variant="outline" onClick={() => setFrom(addDays(data.from, -7))}>Week before</Button>
        <Button variant="outline" onClick={() => setFrom("")} disabled={data.from === data.today}>Today</Button>
        <Button variant="outline" onClick={() => setFrom(addDays(data.from, 7))}>Week after</Button>
        <Input type="date" aria-label="Show the week starting on" className="w-44" value={data.from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
      </div>
      <Card>
        <CardContent className="divide-y pt-2">
          {days.map((day) => {
            const lines = data.visits.filter((v) => v.date === day);
            return (
              <section key={day} className="py-4">
                <h3 className="flex flex-wrap items-baseline gap-x-3 text-base font-semibold text-gray-900">
                  {showDate(day)}{day === data.today && " (today)"}
                  <span className="text-sm font-normal text-gray-600">{lines.length === 0 ? "No deliveries" : lines.length === 1 ? "1 delivery" : `${lines.length} deliveries`}</span>
                </h3>
                {lines.length > 0 && <ul className="divide-y">{lines.map((line) => row(line))}</ul>}
              </section>
            );
          })}
        </CardContent>
      </Card>
      <MoveDialog visit={moving} today={data.today} onClose={() => setMoving(null)} onDone={load} />
    </div>
  );
}

function SubscribersTab({ canUpdate }: { canUpdate: boolean }) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState({ search: "", status: "", page: 1 });
  const [data, setData] = useState<SubscriberList | null>(null);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await subscriptions.list(query);
      setData(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [query]);
  useEffect(() => { load(); }, [load]);

  const open = data?.subscriptions.find((s) => s.id === openId);
  const close = () => { setOpenId(""); setCancelling(false); setNote(""); };
  const cancel = async () => {
    if (!open || busy) return;
    setBusy(true);
    const ok = await run(subscriptions.cancel(open.id, note));
    setBusy(false);
    if (ok) { close(); await load(); }
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <form className="mb-5 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setQuery({ ...query, search: text.trim(), page: 1 }); }}>
          <Input className="w-72" aria-label="Search subscribers" placeholder="Name, email, phone, pincode or number" value={text} onChange={(e) => setText(e.target.value)} />
          <select aria-label="Status" className={SELECT} value={query.status} onChange={(e) => setQuery({ ...query, status: e.target.value, page: 1 })}>
            <option value="">All</option>
            {Object.entries(STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <Button type="submit" variant="outline">Search</Button>
        </form>
        {failed ? <Failed retry={load} /> : !data ? <Loading /> : data.subscriptions.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-600">{query.search || query.status ? "No subscription matches your search." : "No subscriptions yet. They show here once a customer has paid."}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-gray-600"><tr className="border-b">{["Customer", "Flowers", "Delivered", "Paid", "Status", ""].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {data.subscriptions.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-3 pr-4"><span className="block font-medium text-gray-900">{s.name}</span><span className="text-gray-600">{s.phone}</span></td>
                      <td className="py-3 pr-4"><span className="block">{s.planName}</span><span className="text-gray-600">{s.frequency}, {s.weekday}</span></td>
                      <td className="py-3 pr-4">{s.delivered} of {s.deliveries}</td>
                      <td className="py-3 pr-4">{rupees(s.amount)}</td>
                      <td className="py-3 pr-4">{STATUS[s.status]}</td>
                      <td className="py-3 text-right"><Button size="sm" variant="outline" onClick={() => setOpenId(s.id)}>Details</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.pages > 1 && (
              <div className="mt-4 flex items-center gap-3 text-sm">
                <Button size="sm" variant="outline" disabled={data.page <= 1} onClick={() => setQuery({ ...query, page: data.page - 1 })}>Previous</Button>
                Page {data.page} of {data.pages}
                <Button size="sm" variant="outline" disabled={data.page >= data.pages} onClick={() => setQuery({ ...query, page: data.page + 1 })}>Next</Button>
              </div>
            )}
          </>
        )}
      </CardContent>

      <Dialog open={!!open} onOpenChange={(isOpen) => !isOpen && close()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {open && (
            <>
              <DialogHeader><DialogTitle>{open.name}</DialogTitle><DialogDescription>{open.number}, {STATUS[open.status].toLowerCase()}</DialogDescription></DialogHeader>
              <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                {[
                  ["Flowers", `${open.planName}, ${open.frequency.toLowerCase()}`], ["Day and time", `${open.weekday}, ${open.time}`], ["Place", open.place], ["Address", open.address],
                  ["Phone", open.phone], ["Email", open.email], ["Paid", `${rupees(open.amount)} on ${new Date(open.paidAt).toLocaleDateString("en-IN")}`],
                  ["Duration", `${open.months} ${open.months === 1 ? "month" : "months"}`], ["Notes", open.notes], ["Why it was cancelled", open.cancelNote],
                ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-gray-600">{label}</dt><dd className="break-words text-gray-900">{value}</dd></div>)}
              </dl>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Deliveries ({open.delivered} of {open.deliveries} done)</h3>
                <ul className="max-h-52 divide-y overflow-y-auto rounded-md border px-3 text-sm">
                  {open.visits.map((v) => <li key={v.id} className="flex justify-between gap-4 py-2"><span>{showDate(v.date)}</span><span className="text-gray-600">{{ PLANNED: "Planned", DELIVERED: "Delivered", CANCELLED: "Cancelled" }[v.status]}</span></li>)}
                </ul>
                <p className="mt-2 text-sm text-gray-600">Move a delivery or mark it as delivered under Schedule.</p>
              </div>
              {open.status === "CANCELLED" && open.unused > 0 && <p className="text-sm text-gray-700">The deliveries that were not made cost {rupees(open.unused)}. Refunds are made by you in Razorpay.</p>}
              {canUpdate && open.status === "ACTIVE" && (cancelling ? (
                <div className="space-y-3 rounded-md border border-red-200 p-4 text-sm">
                  <p>This stops all deliveries still to come and emails the customer. It cannot be undone. The deliveries not made cost {rupees(open.unused)}; <strong>no money is sent back by itself</strong>, so refund it in Razorpay.</p>
                  <div><Label htmlFor="cancel-note">Reason (only you see this)</Label><Textarea id="cancel-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></div>
                  <div className="flex gap-2"><Button variant="destructive" disabled={busy} onClick={cancel}>Cancel this subscription</Button><Button variant="outline" onClick={() => setCancelling(false)}>Keep it</Button></div>
                </div>
              ) : <div><Button variant="outline" className="text-red-700" onClick={() => setCancelling(true)}>Cancel subscription…</Button></div>)}
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

const NEW_PLAN = { id: "", name: "", description: "", price: "", position: "0", isActive: true, image: null as string | null };

function PlansTab({ canCreate, canUpdate, canDelete }: { canCreate: boolean; canUpdate: boolean; canDelete: boolean }) {
  const [data, setData] = useState<Setup | null>(null);
  const [failed, setFailed] = useState(false);
  const [settings, setSettings] = useState({ isOpen: true, startDays: "2", discounts: {} as Record<string, string> });
  const [plan, setPlan] = useState<typeof NEW_PLAN | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next: Setup = (await subscriptions.setup()).data.data;
      setData(next);
      setSettings({
        isOpen: next.settings.isOpen, startDays: String(next.settings.startDays),
        discounts: Object.fromEntries(next.months.map((m) => [m, String(next.settings.discounts?.[m] ?? 0)])),
      });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (failed) return <Failed retry={load} />;
  if (!data) return <Loading />;

  const openPlan = (p: Plan | null) => {
    setFile(null);
    setPlan(p ? { ...p, description: p.description ?? "", price: String(p.price), position: String(p.position) } : { ...NEW_PLAN, position: String(data.plans.length) });
  };
  const savePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!plan || busy) return;
    const body = new FormData();
    (["name", "description", "price", "position"] as const).forEach((key) => body.append(key, plan[key]));
    body.append("isActive", String(plan.isActive));
    if (file) body.append("image", file);
    setBusy(true);
    const ok = await run(plan.id ? subscriptions.savePlan(plan.id, body) : subscriptions.addPlan(body));
    setBusy(false);
    if (ok) { setPlan(null); await load(); }
  };
  const saveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (await run(subscriptions.saveSettings(settings))) await load();
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      {!data.payable && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          The store shows &quot;Coming soon&quot; because Razorpay is not on yet. Subscriptions are paid in full at the start, so they need it. <Link className="underline" to="/payment-gateway-settings">Open Payment Gateway Settings</Link>
        </div>
      )}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0">
          <div><CardTitle className="text-lg">Sizes</CardTitle><p className="mt-1 text-sm text-gray-600">The price is for one delivery, with delivery included. Running subscriptions keep their old price.</p></div>
          {canCreate && <Button onClick={() => openPlan(null)}><Plus className="mr-2 h-4 w-4" /> Add size</Button>}
        </CardHeader>
        <CardContent className="divide-y">
          {data.plans.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-4 py-4 text-sm">
              {p.image ? <img src={p.image} alt="" className="h-16 w-16 rounded-md object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-md bg-gray-100 text-center text-xs text-gray-600">No photo</span>}
              <div className="min-w-[200px] flex-1"><p className="font-medium text-gray-900">{p.name}{!p.isActive && " (hidden)"}</p><p className="text-gray-600">{p.description}</p></div>
              <span className="font-medium">{rupees(p.price)}</span>
              {canUpdate && <Button variant="ghost" size="icon" aria-label={`Edit ${p.name}`} onClick={() => openPlan(p)}><Pencil className="h-4 w-4" /></Button>}
              {canDelete && <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} onClick={async () => { if (window.confirm(`Delete the size ${p.name}? Running subscriptions keep going.`) && (await run(subscriptions.deletePlan(p.id)))) await load(); }}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
            </div>
          ))}
          {data.plans.length === 0 && <p className="py-8 text-center text-sm text-gray-600">No sizes yet. Customers cannot subscribe until you add one.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">Settings</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveSettings}>
            <fieldset disabled={!canUpdate || busy} className="space-y-5">
              <div className="flex items-center gap-3"><Switch id="sub-open" disabled={!canUpdate} checked={settings.isOpen} onCheckedChange={(isOpen) => setSettings({ ...settings, isOpen })} /><Label htmlFor="sub-open">Take new subscriptions</Label></div>
              <div className="max-w-xs"><Label htmlFor="sub-days">Days before the first delivery</Label><Input id="sub-days" type="number" min={1} max={30} required value={settings.startDays} onChange={(e) => setSettings({ ...settings, startDays: e.target.value })} /></div>
              <div>
                <p className="mb-2 text-sm font-medium">Discount for a longer subscription (%)</p>
                <div className="grid max-w-2xl gap-4 sm:grid-cols-4">
                  {data.months.map((m) => <div key={m}><Label htmlFor={`sub-off-${m}`}>{m === 1 ? "1 month" : `${m} months`}</Label><Input id={`sub-off-${m}`} type="number" min={0} max={90} step="0.01" value={settings.discounts[m] ?? "0"} onChange={(e) => setSettings({ ...settings, discounts: { ...settings.discounts, [m]: e.target.value } })} /></div>)}
                </div>
              </div>
              {canUpdate && <Button type="submit">Save settings</Button>}
            </fieldset>
          </form>
        </CardContent>
      </Card>

      <Dialog open={!!plan} onOpenChange={(isOpen) => !isOpen && setPlan(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {plan && (
            <form onSubmit={savePlan} className="space-y-4">
              <DialogHeader><DialogTitle>{plan.id ? `Edit ${plan.name}` : "Add a size"}</DialogTitle><DialogDescription>Customers see this on the flower subscription page.</DialogDescription></DialogHeader>
              <div><Label htmlFor="plan-name">Name</Label><Input id="plan-name" required maxLength={60} value={plan.name} onChange={(e) => setPlan({ ...plan, name: e.target.value })} /></div>
              <div><Label htmlFor="plan-text">Description</Label><Textarea id="plan-text" rows={2} maxLength={300} value={plan.description} onChange={(e) => setPlan({ ...plan, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label htmlFor="plan-price">Price for one delivery (₹)</Label><Input id="plan-price" type="number" required min={1} max={100000} step="0.01" value={plan.price} onChange={(e) => setPlan({ ...plan, price: e.target.value })} /></div>
                <div><Label htmlFor="plan-position">Position (0 = first)</Label><Input id="plan-position" type="number" min={0} max={999} value={plan.position} onChange={(e) => setPlan({ ...plan, position: e.target.value })} /></div>
              </div>
              <div><Label htmlFor="plan-photo">{plan.image ? "Replace the photo" : "Photo"}</Label><Input id="plan-photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
              <div className="flex items-center gap-3"><Switch id="plan-active" checked={plan.isActive} onCheckedChange={(isActive) => setPlan({ ...plan, isActive })} /><Label htmlFor="plan-active">Show on the store</Label></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setPlan(null)}>Close</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function SubscriptionsPage() {
  const { canCreate, canUpdate, canDelete } = usePermission("orders");
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-gray-800">Flower subscriptions</h1><p className="mt-1 text-sm text-gray-600">What to deliver and when, who has subscribed, and what it costs.</p></div>
      <Tabs defaultValue="schedule">
        <TabsList className="h-auto flex-wrap justify-start"><TabsTrigger value="schedule">Schedule</TabsTrigger><TabsTrigger value="subscribers">Subscribers</TabsTrigger><TabsTrigger value="plans">Sizes and prices</TabsTrigger></TabsList>
        <TabsContent value="schedule"><ScheduleTab canUpdate={canUpdate} /></TabsContent>
        <TabsContent value="subscribers"><SubscribersTab canUpdate={canUpdate} /></TabsContent>
        <TabsContent value="plans"><PlansTab canCreate={canCreate} canUpdate={canUpdate} canDelete={canDelete} /></TabsContent>
      </Tabs>
    </div>
  );
}
