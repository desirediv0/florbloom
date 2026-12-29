import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { META_DESCRIPTION_MAX, META_TITLE_MAX } from "@/lib/blogSeo";

interface BlogSeoSectionProps {
  idPrefix: string;
  metaTitle: string;
  metaDescription: string;
  keywords?: string;
  onChange: (patch: { metaTitle?: string; metaDescription?: string; keywords?: string }) => void;
  onAutoGenerate: () => void;
  previewPath: string;
  /** What the storefront shows when a field is left empty */
  fallbackTitle: string;
  fallbackDescription: string;
  showKeywords?: boolean;
}

const counter = (len: number, max: number) => (len === 0 ? "text-[#9CA3AF]" : len > max ? "text-red-600" : "text-green-600");

export function BlogSeoSection({
  idPrefix,
  metaTitle,
  metaDescription,
  keywords = "",
  onChange,
  onAutoGenerate,
  previewPath,
  fallbackTitle,
  fallbackDescription,
  showKeywords = true,
}: BlogSeoSectionProps) {
  const shownTitle = metaTitle.trim() || fallbackTitle;
  const shownDescription = metaDescription.trim() || fallbackDescription;

  return (
    <div className="min-w-0 space-y-4 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[#1F2937]">SEO configuration</h3>
          <p className="text-xs text-[#9CA3AF]">What Google shows for this page. Empty fields are filled automatically.</p>
        </div>
        <Button type="button" variant="outline" size="sm" className="shrink-0 self-start" onClick={onAutoGenerate}>
          <Sparkles className="mr-1 h-3.5 w-3.5" /> Auto-generate SEO meta
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor={`${idPrefix}-mt`} className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Meta title</Label>
          <span className={`font-mono text-xs ${counter(metaTitle.length, META_TITLE_MAX)}`}>{metaTitle.length} / {META_TITLE_MAX} chars</span>
        </div>
        <Input id={`${idPrefix}-mt`} value={metaTitle} maxLength={120} onChange={(e) => onChange({ metaTitle: e.target.value })} placeholder={fallbackTitle || "Meta title…"} className="bg-white" />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor={`${idPrefix}-md`} className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Meta description</Label>
          <span className={`font-mono text-xs ${counter(metaDescription.length, META_DESCRIPTION_MAX)}`}>{metaDescription.length} / {META_DESCRIPTION_MAX} chars</span>
        </div>
        <Textarea id={`${idPrefix}-md`} value={metaDescription} rows={3} maxLength={320} onChange={(e) => onChange({ metaDescription: e.target.value })} placeholder={fallbackDescription || "Meta description…"} className="bg-white" />
      </div>

      {showKeywords && (
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-kw`} className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">Meta keywords</Label>
          <Input id={`${idPrefix}-kw`} value={keywords} maxLength={500} onChange={(e) => onChange({ keywords: e.target.value })} placeholder="comma, separated, keywords" className="bg-white" />
        </div>
      )}

      {(shownTitle || shownDescription) && (
        <div className="min-w-0 rounded-md border border-[#E5E7EB] bg-white p-3">
          <p className="mb-1 text-[11px] uppercase tracking-wide text-[#9CA3AF]">Google preview</p>
          <p className="truncate text-xs text-[#4D5156]">{previewPath}</p>
          <p className="line-clamp-2 break-words text-[17px] leading-snug text-[#1A0DAB]">{shownTitle.slice(0, 70) || "Page title"}</p>
          <p className="line-clamp-3 break-words text-[13px] leading-snug text-[#4D5156]">{shownDescription.slice(0, 170)}</p>
        </div>
      )}
    </div>
  );
}
