import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/api";
import { usePermission } from "@/hooks/usePermission";

type Form = {
  googleAnalyticsIds: string;
  googleTagManagerId: string;
  googleSiteVerification: string;
  metaPixelIds: string;
  metaDomainVerification: string;
  bingSiteVerification: string;
  clarityId: string;
};

const EMPTY: Form = {
  googleAnalyticsIds: "",
  googleTagManagerId: "",
  googleSiteVerification: "",
  metaPixelIds: "",
  metaDomainVerification: "",
  bingSiteVerification: "",
  clarityId: "",
};

// Same rules as the server (so mistakes show up before saving)
const CHECKS: Record<keyof Form, { re: RegExp; list?: boolean; hint: string }> = {
  googleAnalyticsIds: { re: /^(G|AW|DC)-[A-Z0-9]{4,20}$/, list: true, hint: "Looks like G-XXXXXXXXXX" },
  googleTagManagerId: { re: /^GTM-[A-Z0-9]{4,12}$/, hint: "Looks like GTM-XXXXXXX" },
  googleSiteVerification: { re: /^[A-Za-z0-9_-]{10,100}$/, hint: "Only the content value, not the whole tag" },
  metaPixelIds: { re: /^\d{8,20}$/, list: true, hint: "A number of 8-20 digits" },
  metaDomainVerification: { re: /^[A-Za-z0-9_-]{10,100}$/, hint: "Only the content value, not the whole tag" },
  bingSiteVerification: { re: /^[A-Za-z0-9_-]{10,100}$/, hint: "Only the content value, not the whole tag" },
  clarityId: { re: /^[a-z0-9]{6,15}$/, hint: "Project ID from your Clarity dashboard" },
};

const validate = (key: keyof Form, value: string): string | null => {
  const text = value.trim();
  if (!text) return null;
  const def = CHECKS[key];
  const parts = def.list ? text.split(/[\s,]+/).filter(Boolean) : [text];
  const bad = parts.find((p) => !def.re.test(p));
  return bad ? `"${bad.slice(0, 24)}" is not valid. ${def.hint}.` : null;
};

const SECTIONS: {
  title: string;
  description: string;
  fields: { key: keyof Form; label: string; placeholder: string; help: string }[];
}[] = [
  {
    title: "Google",
    description: "Analytics, Tag Manager and Search Console.",
    fields: [
      { key: "googleAnalyticsIds", label: "Google Analytics ID(s)", placeholder: "G-XXXXXXXXXX", help: "Add more than one by separating with commas. From Analytics → Admin → Data streams." },
      { key: "googleTagManagerId", label: "Google Tag Manager ID", placeholder: "GTM-XXXXXXX", help: "From tagmanager.google.com. If you manage Analytics inside GTM, leave the Analytics ID empty to avoid counting visits twice." },
      { key: "googleSiteVerification", label: "Google Search Console verification", placeholder: "abc123...", help: "The content value of the google-site-verification meta tag." },
    ],
  },
  {
    title: "Meta (Facebook / Instagram)",
    description: "Ads pixel and domain verification.",
    fields: [
      { key: "metaPixelIds", label: "Meta Pixel ID(s)", placeholder: "1234567890123456", help: "From Events Manager. Separate several pixels with commas." },
      { key: "metaDomainVerification", label: "Meta domain verification", placeholder: "abc123...", help: "The content value of the facebook-domain-verification meta tag." },
    ],
  },
  {
    title: "Other",
    description: "Bing and Microsoft Clarity.",
    fields: [
      { key: "bingSiteVerification", label: "Bing Webmaster verification", placeholder: "ABC123...", help: "The content value of the msvalidate.01 meta tag." },
      { key: "clarityId", label: "Microsoft Clarity project ID", placeholder: "abcd1234ef", help: "Heatmaps and recordings. Loaded last so it never slows the page." },
    ],
  },
];

export default function TrackingSettingsPage() {
  const { canUpdate } = usePermission("settings");
  const [saved, setSaved] = useState<Form>(EMPTY);
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await api.get("/api/admin/tracking-settings");
      const data = { ...EMPTY, ...(res.data?.data || {}) };
      setSaved(data);
      setForm(data);
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || err?.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const errors = (Object.keys(form) as (keyof Form)[]).reduce((acc, k) => {
    const e = validate(k, form[k]);
    if (e) acc[k] = e;
    return acc;
  }, {} as Partial<Record<keyof Form, string>>);
  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k].trim() !== saved[k].trim());
  const hasErrors = Object.keys(errors).length > 0;

  const handleSave = async () => {
    if (hasErrors) return toast.error("Please fix the highlighted fields");
    try {
      setSaving(true);
      const res = await api.patch("/api/admin/tracking-settings", form);
      const data = { ...EMPTY, ...(res.data?.data || {}) };
      setSaved(data);
      setForm(data);
      toast.success("Saved. The store picks it up within a few minutes.");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const activeCount = (Object.keys(saved) as (keyof Form)[]).filter((k) => saved[k]).length;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">Tracking &amp; Verification</h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            Add your Google and Meta IDs here and the store starts tracking. Clear a field and save to remove it. No code changes needed.
          </p>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : loadError ? (
        <Card className="rounded-xl border-[#FEE2E2]">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertTriangle className="h-8 w-8 text-[#EF4444]" />
            <p className="text-sm text-[#9CA3AF]">{loadError}</p>
            <Button onClick={load}>Try again</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-lg bg-[#F3F7F6] p-3 text-sm text-[#4B5563]">
            <CheckCircle2 className="h-4 w-4 text-[#2E7D32]" />
            {activeCount === 0 ? "Nothing is being tracked yet." : `${activeCount} item${activeCount > 1 ? "s" : ""} active on the store.`}
          </div>

          {SECTIONS.map((section) => (
            <Card key={section.title} className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <CardHeader>
                <CardTitle className="text-lg">{section.title}</CardTitle>
                <CardDescription>{section.description}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5 md:grid-cols-2">
                {section.fields.map((f) => (
                  <div key={f.key} className="space-y-2">
                    <Label htmlFor={f.key}>{f.label}</Label>
                    <Input
                      id={f.key}
                      value={form[f.key]}
                      disabled={!canUpdate || saving}
                      placeholder={f.placeholder}
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      className={errors[f.key] ? "border-red-400" : ""}
                    />
                    {errors[f.key] ? (
                      <p className="text-xs text-red-600">{errors[f.key]}</p>
                    ) : (
                      <p className="text-xs text-[#9CA3AF]">{f.help}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}

          {canUpdate && (
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">{dirty ? "You have unsaved changes." : "Everything is saved."}</p>
              <div className="flex gap-3">
                <Button variant="outline" disabled={!dirty || saving} onClick={() => setForm(saved)}>
                  Reset
                </Button>
                <Button onClick={handleSave} disabled={!dirty || saving || hasErrors}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
