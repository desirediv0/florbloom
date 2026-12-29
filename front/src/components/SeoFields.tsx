import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  buildAutoDescription,
  buildAutoTitle,
  DESCRIPTION_MAX,
  TITLE_MAX,
} from "@/lib/seoAuto";

interface SeoFieldsProps {
  idPrefix: string;
  title: string;
  description: string;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  /** Page name + description: used for the automatic fallback (same rules as the storefront). */
  name: string;
  pageDescription?: string;
  parentName?: string;
  /** Path shown in the preview, e.g. "/category/womens-wellness" */
  previewPath?: string;
}

const counterClass = (len: number, max: number) =>
  len === 0 ? "text-[#9CA3AF]" : len > max ? "text-red-600" : "text-green-600";

/**
 * Meta title + meta description for search engines, with character counters
 * (Google cuts titles at ~60 and descriptions at ~160 characters), a live
 * Google-style preview and an "Auto-fill" button. When left empty the
 * storefront generates the same text automatically.
 */
export function SeoFields({
  idPrefix,
  title,
  description,
  onTitleChange,
  onDescriptionChange,
  name,
  pageDescription = "",
  parentName,
  previewPath = "",
}: SeoFieldsProps) {
  const autoTitle = buildAutoTitle(name, parentName);
  const autoDescription = buildAutoDescription(name, pageDescription, parentName);
  const usingAutoTitle = !title.trim();
  const usingAutoDescription = !description.trim();
  const shownTitle = title.trim() || autoTitle;
  const shownDescription = description.trim() || autoDescription;

  return (
    <div className="min-w-0 space-y-4 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#1F2937]">Search engine listing (SEO)</h3>
          <p className="text-xs text-[#9CA3AF]">
            What Google shows for this page. Leave blank and it is written automatically from the name and description.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 self-start"
          disabled={!name.trim()}
          onClick={() => {
            onTitleChange(autoTitle);
            onDescriptionChange(autoDescription);
          }}
        >
          <Sparkles className="mr-1 h-3.5 w-3.5" /> Auto-fill
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${idPrefix}-meta-title`} className="text-sm font-medium text-[#4B5563]">
            Meta title
          </Label>
          <span className={`text-xs ${counterClass(title.length, TITLE_MAX)}`}>
            {title.length}/{TITLE_MAX}
          </span>
        </div>
        <Input
          id={`${idPrefix}-meta-title`}
          value={title}
          maxLength={120}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={autoTitle || "e.g. Women's Wellness Supplements | Hormonal Balance & Energy"}
          className="border-[#E5E7EB] bg-white focus:border-primary"
        />
        {usingAutoTitle && autoTitle && (
          <p className="text-xs text-[#9CA3AF]">Empty: the automatic title above will be used.</p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${idPrefix}-meta-description`} className="text-sm font-medium text-[#4B5563]">
            Meta description
          </Label>
          <span className={`text-xs ${counterClass(description.length, DESCRIPTION_MAX)}`}>
            {description.length}/{DESCRIPTION_MAX}
          </span>
        </div>
        <Textarea
          id={`${idPrefix}-meta-description`}
          value={description}
          maxLength={320}
          rows={3}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder={autoDescription || "One or two sentences that make people want to click. Mention the main keyword once."}
          className="border-[#E5E7EB] bg-white focus:border-primary"
        />
        {usingAutoDescription && autoDescription && (
          <p className="text-xs text-[#9CA3AF]">Empty: the automatic description below will be used.</p>
        )}
      </div>

      {(shownTitle || shownDescription) && (
        <div className="min-w-0 rounded-md border border-[#E5E7EB] bg-white p-3">
          <p className="mb-1 text-[11px] uppercase tracking-wide text-[#9CA3AF]">
            Google preview {(usingAutoTitle || usingAutoDescription) && "(automatic text)"}
          </p>
          {previewPath && <p className="truncate text-xs text-[#4D5156]">{previewPath}</p>}
          <p className="line-clamp-2 break-words text-[17px] leading-snug text-[#1A0DAB]">
            {shownTitle.slice(0, 70) || "Page title"}
          </p>
          <p className="line-clamp-3 break-words text-[13px] leading-snug text-[#4D5156]">
            {shownDescription.slice(0, 170) || "Page description"}
          </p>
        </div>
      )}
    </div>
  );
}
