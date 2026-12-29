import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, X } from "lucide-react";
import { personalisation as personalisationApi } from "@/api/adminService";
import ProductPicker, { CHECKBOX, countOf, toggle, type PickerProduct } from "@/components/ProductPicker";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// Shape and limits: server/utils/personalisation.js
interface Settings {
  texts: { on: boolean; items: { label: string; max: number; required: boolean }[] };
  choices: { on: boolean; items: { label: string; options: string[] }[] };
  fonts: { on: boolean; items: string[] };
  colors: { on: boolean; items: { name: string; hex: string }[] };
  photos: { on: boolean; min: number; max: number; shape: string };
  link: { on: boolean; label: string; required: boolean };
  preview: { on: boolean; x: number; y: number; size: number };
}
type Part = keyof Settings;
interface Product extends PickerProduct { personalisation: Settings | null }
interface Data { products: Product[]; fonts: { id: string; label: string }[]; maxPhotos: number }

const START: Settings = {
  texts: { on: false, items: [{ label: "Your text", max: 30, required: true }] },
  choices: { on: false, items: [{ label: "Theme", options: ["Initials", "Monogram", "Caricature"] }] },
  fonts: { on: false, items: ["elegant", "handwritten", "classic", "modern"] },
  colors: { on: false, items: [{ name: "Gold", hex: "#A8791F" }, { name: "Plum", hex: "#4A2B78" }] },
  photos: { on: false, min: 1, max: 1, shape: "square" },
  link: { on: false, label: "Song or video link for a QR code", required: false },
  preview: { on: false, x: 50, y: 50, size: 7 },
};
const EXAMPLES = [
  { label: "Theme", options: ["Initials", "Monogram", "Caricature"] },
  { label: "Egg or eggless", options: ["Eggless", "With egg"] },
  { label: "Flavour", options: ["Chocolate", "Vanilla", "Butterscotch"] },
];
const NAMES: [Part, string][] = [["texts", "Text"], ["fonts", "Fonts"], ["colors", "Colours"], ["choices", "Choices"], ["photos", "Photos"], ["link", "Link"], ["preview", "Preview"]];
const describe = (p: Product) => (p.personalisation ? NAMES.filter(([key]) => p.personalisation![key].on).map(([, name]) => name).join(", ") : "");

/** One part with its on/off switch. The setup only shows while it is on. */
function Section({ title, text, on, disabled, onToggle, children }: { title: string; text: string; on: boolean; disabled?: boolean; onToggle: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <section className="border-b py-4 last:border-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
          <p className="text-sm text-gray-600">{text}</p>
        </div>
        <Switch aria-label={title} checked={on} disabled={disabled} onCheckedChange={onToggle} />
      </div>
      {on && <div className="mt-3 space-y-3">{children}</div>}
    </section>
  );
}

const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button type="button" variant="ghost" size="icon" aria-label={label} onClick={onClick}><X className="h-4 w-4" /></Button>
);
const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button type="button" variant="outline" size="sm" onClick={onClick}><Plus className="mr-1 h-4 w-4" /> {label}</Button>
);

export default function PersonalisationPage() {
  const { canUpdate } = usePermission("products");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  // Null until the admin changes something
  const [draft, setDraft] = useState<Settings | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await personalisationApi.get();
      setData(res.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (failed && !data) {
    return (
      <div className="py-20 text-center">
        <p className="mb-4 text-sm text-gray-600">Could not load personalisation.</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!data) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const chosen = data.products.filter((p) => selected.includes(p.id));
  const sameForAll = chosen.every((p) => JSON.stringify(p.personalisation) === JSON.stringify(chosen[0].personalisation));
  const settings: Settings = draft || (chosen.length > 0 && sameForAll && chosen[0].personalisation) || START;
  const allOff = !settings.texts.on && !settings.choices.on && !settings.photos.on && !settings.link.on;
  const picture = chosen.find((p) => p.image)?.image;
  // Pictures that ship with the store (/art/...) are served by the store, not by the admin
  const photo = picture?.startsWith("/") ? `${import.meta.env.VITE_STORE_URL || ""}${picture}` : picture;

  const set = <K extends Part>(part: K, change: Partial<Settings[K]>) => setDraft({ ...settings, [part]: { ...settings[part], ...change } });
  const setItem = <K extends "texts" | "choices" | "colors">(part: K, index: number, change: Partial<Settings[K]["items"][number]>) =>
    set(part, { items: (settings[part].items as any[]).map((item, i) => (i === index ? { ...item, ...change } : item)) } as any);
  const addItem = (part: "texts" | "choices" | "colors", item: any) => set(part, { items: [...settings[part].items, item] } as any);
  const removeItem = (part: "texts" | "choices" | "colors", index: number) => set(part, { items: (settings[part].items as any[]).filter((_, i) => i !== index) } as any);

  const save = async () => {
    setSaving(true);
    try {
      const res = await personalisationApi.set(chosen.map((p) => p.id), settings);
      toast.success(res.data.message);
      setSelected([]);
      setDraft(null);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">Personalisation</h1>
        <p className="mt-1 max-w-3xl text-sm text-gray-600">
          What customers can add to a gift, bouquet or cake: their text, photos, a theme or a song link. For anything that changes the price, such as cake weight, use the variants in the product form instead.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <ProductPicker products={data.products} selected={selected} onChange={setSelected} describe={describe} noneLabel="No personalisation" />

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-lg">2. Switch on what they offer</CardTitle></CardHeader>
          <CardContent>
            {chosen.length > 1 && !sameForAll && !draft && (
              <p className="text-sm text-gray-600">These products have different settings now. Saving gives them all the same ones.</p>
            )}

            <Section title="Text" text="A name or message for a ribbon, mug, cushion or cake" on={settings.texts.on} disabled={!canUpdate} onToggle={(on) => setDraft({ ...settings, texts: { ...settings.texts, on }, ...(!on && { fonts: { ...settings.fonts, on }, colors: { ...settings.colors, on }, preview: { ...settings.preview, on } }) })}>
              {settings.texts.items.map((box, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1"><Label htmlFor={`text-${i}`}>Name of the box</Label><Input id={`text-${i}`} maxLength={40} placeholder="Message on the cake" value={box.label} onChange={(e) => setItem("texts", i, { label: e.target.value })} /></div>
                  <div className="w-20"><Label htmlFor={`max-${i}`}>Letters</Label><Input id={`max-${i}`} type="number" min={1} max={300} value={box.max || ""} onChange={(e) => setItem("texts", i, { max: Number(e.target.value) })} /></div>
                  <label className="flex h-10 items-center gap-1.5 text-sm"><input type="checkbox" className={CHECKBOX} checked={box.required} onChange={(e) => setItem("texts", i, { required: e.target.checked })} /> Must fill</label>
                  {settings.texts.items.length > 1 && <RemoveButton label={`Remove ${box.label || "text box"}`} onClick={() => removeItem("texts", i)} />}
                </div>
              ))}
              {settings.texts.items.length < 4 && <AddButton label="Another text box" onClick={() => addItem("texts", { label: "", max: 30, required: false })} />}
            </Section>

            {settings.texts.on && (
              <>
                <Section title="Font" text="Customers pick one. The first is chosen at the start." on={settings.fonts.on} disabled={!canUpdate} onToggle={(on) => set("fonts", { on })}>
                  <div className="grid grid-cols-2 gap-2">
                    {data.fonts.map((f) => (
                      <label key={f.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className={CHECKBOX} checked={settings.fonts.items.includes(f.id)} onChange={() => set("fonts", { items: toggle(settings.fonts.items, f.id) })} /> {f.label}</label>
                    ))}
                  </div>
                </Section>

                <Section title="Text or foil colour" text="Customers pick one of these" on={settings.colors.on} disabled={!canUpdate} onToggle={(on) => set("colors", { on })}>
                  {settings.colors.items.map((c, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input type="color" aria-label={`Colour ${i + 1}`} className="h-10 w-14 cursor-pointer rounded-md border border-input p-1" value={c.hex} onChange={(e) => setItem("colors", i, { hex: e.target.value })} />
                      <Input aria-label={`Name of colour ${i + 1}`} maxLength={40} placeholder="Rose gold" value={c.name} onChange={(e) => setItem("colors", i, { name: e.target.value })} />
                      {settings.colors.items.length > 1 && <RemoveButton label={`Remove ${c.name || "colour"}`} onClick={() => removeItem("colors", i)} />}
                    </div>
                  ))}
                  {settings.colors.items.length < 12 && <AddButton label="Another colour" onClick={() => addItem("colors", { name: "", hex: "#6B46A8" })} />}
                </Section>

                <Section title="Live preview" text="Shows the text on the product's first photo while the customer types" on={settings.preview.on} disabled={!canUpdate} onToggle={(on) => set("preview", { on })}>
                  {photo ? (
                    <div className="relative mx-auto w-full max-w-[260px] cursor-crosshair overflow-hidden rounded-lg border" style={{ containerType: "inline-size" }} onClick={(e) => {
                      const box = e.currentTarget.getBoundingClientRect();
                      set("preview", { x: Math.round(((e.clientX - box.left) / box.width) * 100), y: Math.round(((e.clientY - box.top) / box.height) * 100) });
                    }}>
                      <img src={photo} alt="" className="block min-h-[160px] w-full bg-gray-100" />
                      <span className="absolute whitespace-nowrap text-[#2A1B40]" style={{ left: `${settings.preview.x}%`, top: `${settings.preview.y}%`, transform: "translate(-50%, -50%)", fontSize: `${settings.preview.size}cqw` }}>Your text</span>
                    </div>
                  ) : null}
                  <p className="text-sm text-gray-600">{photo ? "Click the photo where the text should go, or use the sliders." : "Choose a product with a photo to see where the text goes."}</p>
                  {([["x", "Left to right", 0, 100], ["y", "Top to bottom", 0, 100], ["size", "Text size", 2, 20]] as const).map(([key, label, min, max]) => (
                    <label key={key} className="flex items-center gap-3 text-sm"><span className="w-28">{label}</span><input type="range" min={min} max={max} value={settings.preview[key]} onChange={(e) => set("preview", { [key]: Number(e.target.value) })} className="flex-1 accent-[#6B46A8]" /></label>
                  ))}
                </Section>
              </>
            )}

            <Section title="Choices" text="Such as a theme, or a cake flavour with the same price" on={settings.choices.on} disabled={!canUpdate} onToggle={(on) => set("choices", { on })}>
              {settings.choices.items.map((c, i) => (
                <div key={i} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-end gap-2">
                    <div className="flex-1"><Label htmlFor={`choice-${i}`}>Name</Label><Input id={`choice-${i}`} maxLength={40} value={c.label} onChange={(e) => setItem("choices", i, { label: e.target.value })} /></div>
                    {settings.choices.items.length > 1 && <RemoveButton label={`Remove ${c.label || "choice"}`} onClick={() => removeItem("choices", i)} />}
                  </div>
                  <div><Label htmlFor={`options-${i}`}>Options (separate with commas)</Label><Input id={`options-${i}`} value={c.options.join(",")} onChange={(e) => setItem("choices", i, { options: e.target.value.split(",") })} /></div>
                </div>
              ))}
              {settings.choices.items.length < 5 && (
                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.filter((x) => !settings.choices.items.some((c) => c.label === x.label)).map((x) => <AddButton key={x.label} label={x.label} onClick={() => addItem("choices", x)} />)}
                  <AddButton label="Another choice" onClick={() => addItem("choices", { label: "", options: [] })} />
                </div>
              )}
            </Section>

            <Section title="Photos" text="Customers upload photos, then move and zoom them to fit" on={settings.photos.on} disabled={!canUpdate} onToggle={(on) => set("photos", { on })}>
              <div className="grid grid-cols-3 gap-3">
                <div><Label htmlFor="photo-min">At least</Label><Input id="photo-min" type="number" min={0} max={data.maxPhotos} value={settings.photos.min} onChange={(e) => set("photos", { min: Number(e.target.value) })} /></div>
                <div><Label htmlFor="photo-max">At most</Label><Input id="photo-max" type="number" min={1} max={data.maxPhotos} value={settings.photos.max} onChange={(e) => set("photos", { max: Number(e.target.value) })} /></div>
                <div>
                  <Label htmlFor="photo-shape">Shape</Label>
                  <select id="photo-shape" className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={settings.photos.shape} onChange={(e) => set("photos", { shape: e.target.value })}>
                    <option value="square">Square</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option>
                  </select>
                </div>
              </div>
            </Section>

            <Section title="Song or video link" text="For a QR code, a Spotify song or a video message card" on={settings.link.on} disabled={!canUpdate} onToggle={(on) => set("link", { on })}>
              <div><Label htmlFor="link-label">What customers read</Label><Input id="link-label" maxLength={60} value={settings.link.label} onChange={(e) => set("link", { label: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className={CHECKBOX} checked={settings.link.required} onChange={(e) => set("link", { required: e.target.checked })} /> Must fill</label>
            </Section>

            {canUpdate && (
              <Button className="mt-4 w-full" disabled={!chosen.length || !draft || saving} onClick={save}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {!chosen.length ? "Choose products first" : allOff ? `Switch off for ${countOf(chosen.length)}` : `Save for ${countOf(chosen.length)}`}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
