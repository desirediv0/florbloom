import { FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarClock, Loader2, MapPin, Trash2, Truck } from "lucide-react";
import { delivery } from "@/api/adminService";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Pincode { id: string; code: string; area: string | null; city: string | null; extraCharge: string; isActive: boolean }
interface Slot { id: string; label: string; maxOrders: number | null; isActive: boolean }
interface Method {
  id: string; code: string; name: string; description: string | null; charge: string; cutoffTime: string | null;
  leadMinutes: number; minDays: number; maxDays: number; isActive: boolean; slots: Slot[];
}
interface Limit { id: string; date: string; slotId: string | null; maxOrders: number; note: string | null; booked: number }
interface PincodeRequest { id: string; email: string; pincode: string; createdAt: string }
interface Settings { pincodes: Pincode[]; methods: Method[]; limits: Limit[]; requests: PincodeRequest[] }

const SELECT = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const showDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Saves when the admin leaves the box or presses Enter, and only if the value changed */
function AutoSaveInput({ value, onSave, label, ...props }: { value: string; onSave: (value: string) => Promise<boolean>; label: string } & Omit<React.ComponentProps<typeof Input>, "value">) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Input
      {...props}
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onBlur={async () => {
        if (text !== value && !(await onSave(text))) setText(value);
      }}
    />
  );
}

export default function DeliveryPage() {
  const { canCreate, canUpdate, canDelete } = usePermission("delivery");
  const [data, setData] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [newPincodes, setNewPincodes] = useState({ codes: "", area: "", city: "", extraCharge: "0" });
  const [newSlot, setNewSlot] = useState({ methodId: "", startTime: "", endTime: "", maxOrders: "" });
  const [newLimit, setNewLimit] = useState({ date: "", slotId: "", maxOrders: "", note: "" });

  const load = useCallback(async () => {
    try {
      const res = await delivery.get();
      setData(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  /** Runs a change, shows the result and reloads. Returns whether it worked. */
  const run = async (action: Promise<any>) => {
    try {
      const res = await action;
      toast.success(res.data.message);
      await load();
      return true;
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not save. Please try again.");
      return false;
    }
  };

  const submitPincodes = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(delivery.addPincodes(newPincodes))) setNewPincodes({ codes: "", area: "", city: "", extraCharge: "0" });
  };
  const submitSlot = async (e: FormEvent) => {
    e.preventDefault();
    // "00:00" as an end time means midnight at the end of the day
    const endTime = newSlot.endTime === "00:00" ? "24:00" : newSlot.endTime;
    if (await run(delivery.addSlot({ ...newSlot, endTime }))) setNewSlot({ ...newSlot, startTime: "", endTime: "", maxOrders: "" });
  };
  const submitLimit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(delivery.setLimit(newLimit))) setNewLimit({ date: "", slotId: "", maxOrders: "", note: "" });
  };

  if (failed && !data) {
    return (
      <div className="py-20 text-center">
        <p className="mb-4 text-sm text-gray-600">Could not load delivery settings.</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const slotName = (slotId: string | null) => {
    if (!slotId) return "Whole day";
    const method = data.methods.find((m) => m.slots.some((s) => s.id === slotId));
    return `${method?.name}: ${method?.slots.find((s) => s.id === slotId)?.label}`;
  };
  const query = search.trim().toLowerCase();
  const pincodes = data.pincodes.filter((p) => `${p.code} ${p.area ?? ""} ${p.city ?? ""}`.toLowerCase().includes(query));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">Delivery</h1>
        <p className="mt-1 text-sm text-gray-600">
          Where you deliver, what it costs, and which times customers can choose. Changes show on the store straight away.
        </p>
      </div>

      <Tabs defaultValue="pincodes">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="pincodes">Pincodes ({data.pincodes.length})</TabsTrigger>
          <TabsTrigger value="slots">Delivery types and slots</TabsTrigger>
          <TabsTrigger value="limits">Peak days</TabsTrigger>
          <TabsTrigger value="requests">Area requests ({data.requests.length})</TabsTrigger>
        </TabsList>

        {/* Pincodes */}
        <TabsContent value="pincodes" className="space-y-6">
          {canCreate && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><MapPin className="h-5 w-5" /> Add pincodes</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={submitPincodes} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                  <div className="lg:col-span-2"><Label htmlFor="codes">Pincodes (separate with commas)</Label><Input id="codes" required placeholder="110071, 110078" value={newPincodes.codes} onChange={(e) => setNewPincodes({ ...newPincodes, codes: e.target.value })} /></div>
                  <div><Label htmlFor="area">Area</Label><Input id="area" placeholder="Dwarka" value={newPincodes.area} onChange={(e) => setNewPincodes({ ...newPincodes, area: e.target.value })} /></div>
                  <div><Label htmlFor="city">City</Label><Input id="city" placeholder="Delhi" value={newPincodes.city} onChange={(e) => setNewPincodes({ ...newPincodes, city: e.target.value })} /></div>
                  <Button type="submit">Add</Button>
                </form>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="pt-6">
              <Input className="mb-4 max-w-xs" aria-label="Search pincodes" placeholder="Search pincode, area or city" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-gray-600"><tr className="border-b"><th className="py-2 pr-4 font-medium">Pincode</th><th className="py-2 pr-4 font-medium">Area</th><th className="py-2 pr-4 font-medium">City</th><th className="py-2 pr-4 font-medium">Extra charge (₹)</th><th className="py-2 pr-4 font-medium">Delivering</th><th /></tr></thead>
                  <tbody>
                    {pincodes.map((p) => (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-2 pr-4 font-medium">{p.code}</td>
                        <td className="py-2 pr-4"><AutoSaveInput className="min-w-[140px]" label={`Area of ${p.code}`} disabled={!canUpdate} value={p.area ?? ""} onSave={(area) => run(delivery.updatePincode(p.id, { area }))} /></td>
                        <td className="py-2 pr-4"><AutoSaveInput className="min-w-[120px]" label={`City of ${p.code}`} disabled={!canUpdate} value={p.city ?? ""} onSave={(city) => run(delivery.updatePincode(p.id, { city }))} /></td>
                        <td className="py-2 pr-4"><AutoSaveInput className="w-24" type="number" min={0} label={`Extra charge for ${p.code}`} disabled={!canUpdate} value={String(Number(p.extraCharge))} onSave={(extraCharge) => run(delivery.updatePincode(p.id, { extraCharge }))} /></td>
                        <td className="py-2 pr-4"><Switch aria-label={`Deliver to ${p.code}`} disabled={!canUpdate} checked={p.isActive} onCheckedChange={(isActive) => run(delivery.updatePincode(p.id, { isActive }))} /></td>
                        <td className="py-2 text-right">{canDelete && <Button variant="ghost" size="icon" aria-label={`Delete ${p.code}`} onClick={() => window.confirm(`Delete pincode ${p.code}?`) && run(delivery.deletePincode(p.id))}><Trash2 className="h-4 w-4 text-red-600" /></Button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {pincodes.length === 0 && <p className="py-8 text-center text-sm text-gray-600">{query ? "No pincode matches your search." : "No pincodes yet. Customers can't order until you add one."}</p>}
              </div>
              <p className="mt-4 text-sm text-gray-600">The extra charge is added to the charge of the delivery type the customer picks.</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Types and slots */}
        <TabsContent value="slots" className="space-y-6">
          {data.methods.map((m) => (
            <Card key={m.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2 text-lg"><Truck className="h-5 w-5" /> {m.name}</CardTitle>
                <Switch aria-label={`Offer ${m.name}`} disabled={!canUpdate} checked={m.isActive} onCheckedChange={(isActive) => run(delivery.updateMethod(m.id, { isActive }))} />
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div><Label>Name</Label><AutoSaveInput label="Name" disabled={!canUpdate} value={m.name} onSave={(name) => run(delivery.updateMethod(m.id, { name }))} /></div>
                  <div><Label>Charge (₹)</Label><AutoSaveInput label="Charge" type="number" min={0} disabled={!canUpdate} value={String(Number(m.charge))} onSave={(charge) => run(delivery.updateMethod(m.id, { charge }))} /></div>
                  <div><Label>Same-day cutoff time</Label><AutoSaveInput label="Cutoff time" type="time" disabled={!canUpdate} value={m.cutoffTime ?? ""} onSave={(cutoffTime) => run(delivery.updateMethod(m.id, { cutoffTime }))} /></div>
                  <div><Label>Minutes needed before a slot</Label><AutoSaveInput label="Minutes needed before a slot" type="number" min={0} disabled={!canUpdate} value={String(m.leadMinutes)} onSave={(leadMinutes) => run(delivery.updateMethod(m.id, { leadMinutes }))} /></div>
                  <div className="sm:col-span-2"><Label>Description</Label><AutoSaveInput label="Description" disabled={!canUpdate} value={m.description ?? ""} onSave={(description) => run(delivery.updateMethod(m.id, { description }))} /></div>
                  <div><Label>Earliest day (0 = today)</Label><AutoSaveInput label="Earliest day" type="number" min={0} disabled={!canUpdate} value={String(m.minDays)} onSave={(minDays) => run(delivery.updateMethod(m.id, { minDays }))} /></div>
                  <div><Label>Latest day</Label><AutoSaveInput label="Latest day" type="number" min={0} disabled={!canUpdate} value={String(m.maxDays)} onSave={(maxDays) => run(delivery.updateMethod(m.id, { maxDays }))} /></div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Time slots</p>
                  <div className="grid gap-2 md:grid-cols-2">
                    {m.slots.map((s) => (
                      <div key={s.id} className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
                        <Switch aria-label={`Offer ${s.label}`} disabled={!canUpdate} checked={s.isActive} onCheckedChange={(isActive) => run(delivery.updateSlot(s.id, { isActive }))} />
                        <span className="flex-1">{s.label}</span>
                        <AutoSaveInput className="h-9 w-28" type="number" min={0} placeholder="No limit" label={`Orders per day for ${s.label}`} disabled={!canUpdate} value={s.maxOrders === null ? "" : String(s.maxOrders)} onSave={(maxOrders) => run(delivery.updateSlot(s.id, { maxOrders }))} />
                        {canDelete && <Button variant="ghost" size="icon" aria-label={`Delete ${s.label}`} onClick={() => window.confirm(`Delete the slot ${s.label}?`) && run(delivery.deleteSlot(s.id))}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-gray-600">The number is the most orders accepted in that slot per day.</p>
                </div>
              </CardContent>
            </Card>
          ))}
          {canCreate && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Add a time slot</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={submitSlot} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                  <div><Label htmlFor="slot-method">Delivery type</Label><select id="slot-method" required className={SELECT} value={newSlot.methodId} onChange={(e) => setNewSlot({ ...newSlot, methodId: e.target.value })}><option value="">Choose</option>{data.methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
                  <div><Label htmlFor="slot-start">From</Label><Input id="slot-start" type="time" required value={newSlot.startTime} onChange={(e) => setNewSlot({ ...newSlot, startTime: e.target.value })} /></div>
                  <div><Label htmlFor="slot-end">To</Label><Input id="slot-end" type="time" required value={newSlot.endTime} onChange={(e) => setNewSlot({ ...newSlot, endTime: e.target.value })} /></div>
                  <div><Label htmlFor="slot-max">Orders per day</Label><Input id="slot-max" type="number" min={0} placeholder="No limit" value={newSlot.maxOrders} onChange={(e) => setNewSlot({ ...newSlot, maxOrders: e.target.value })} /></div>
                  <Button type="submit">Add slot</Button>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Peak days */}
        <TabsContent value="limits" className="space-y-6">
          {canCreate && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><CalendarClock className="h-5 w-5" /> Limit orders on a date</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={submitLimit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                  <div><Label htmlFor="limit-date">Date</Label><Input id="limit-date" type="date" required value={newLimit.date} onChange={(e) => setNewLimit({ ...newLimit, date: e.target.value })} /></div>
                  <div><Label htmlFor="limit-slot">Applies to</Label><select id="limit-slot" className={SELECT} value={newLimit.slotId} onChange={(e) => setNewLimit({ ...newLimit, slotId: e.target.value })}><option value="">Whole day</option>{data.methods.map((m) => <optgroup key={m.id} label={m.name}>{m.slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</optgroup>)}</select></div>
                  <div><Label htmlFor="limit-max">Most orders (0 = closed)</Label><Input id="limit-max" type="number" min={0} required value={newLimit.maxOrders} onChange={(e) => setNewLimit({ ...newLimit, maxOrders: e.target.value })} /></div>
                  <div><Label htmlFor="limit-note">Note</Label><Input id="limit-note" placeholder="Valentine's Day" value={newLimit.note} onChange={(e) => setNewLimit({ ...newLimit, note: e.target.value })} /></div>
                  <Button type="submit">Save limit</Button>
                </form>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="divide-y pt-6">
              {data.limits.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3 text-sm">
                  <span className="font-medium">{showDate(l.date)}</span>
                  <span>{slotName(l.slotId)}</span>
                  <span className={l.booked >= l.maxOrders ? "font-medium text-red-700" : "text-gray-600"}>{l.maxOrders === 0 ? "Closed" : `${l.booked} of ${l.maxOrders} booked`}</span>
                  <span className="flex-1 text-gray-600">{l.note}</span>
                  {canDelete && <Button variant="ghost" size="icon" aria-label={`Remove limit on ${l.date}`} onClick={() => run(delivery.deleteLimit(l.id))}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
                </div>
              ))}
              {data.limits.length === 0 && <p className="py-8 text-center text-sm text-gray-600">No limits set. Add one for busy days such as Valentine's or Rakhi.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Requests */}
        <TabsContent value="requests">
          <Card>
            <CardContent className="divide-y pt-6">
              {data.requests.map((r) => (
                <div key={r.id} className="flex flex-wrap gap-x-6 gap-y-1 py-3 text-sm">
                  <span className="w-20 font-medium">{r.pincode}</span>
                  <span className="flex-1">{r.email}</span>
                  <span className="text-gray-600">{new Date(r.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
              ))}
              {data.requests.length === 0 && <p className="py-8 text-center text-sm text-gray-600">Customers outside your area who ask to be notified will show here.</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
