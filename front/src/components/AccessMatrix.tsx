import { useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface CatalogPage {
  key: string;
  label: string;
  group: string;
  description: string;
  actions: string[];
}

const COLUMNS: { action: string; label: string; hint: string }[] = [
  { action: "read", label: "View", hint: "Can open the page and see the data" },
  { action: "create", label: "Add", hint: "Can add new records" },
  { action: "update", label: "Edit", hint: "Can change existing records" },
  { action: "delete", label: "Delete", hint: "Can delete records" },
];

interface Preset {
  label: string;
  description: string;
  build: (pages: CatalogPage[]) => string[];
}

const everything = (pages: CatalogPage[]) => pages.flatMap((p) => p.actions.map((a) => `${p.key}:${a}`));

const pick = (pages: CatalogPage[], spec: Record<string, string[]>) =>
  pages.flatMap((p) =>
    (spec[p.key] || []).filter((a) => p.actions.includes(a)).map((a) => `${p.key}:${a}`)
  );

export const PRESETS: Preset[] = [
  { label: "No access", description: "Start from nothing", build: () => [] },
  {
    label: "View only",
    description: "Can look at every page, change nothing",
    build: (pages) => pages.map((p) => `${p.key}:read`),
  },
  {
    label: "Support team",
    description: "Orders, customers, enquiries, reviews, FAQs",
    build: (pages) =>
      pick(pages, {
        dashboard: ["read"],
        orders: ["read", "update"],
        users: ["read"],
        contact: ["read", "update"],
        reviews: ["read", "update"],
        faqs: ["read", "create", "update"],
      }),
  },
  {
    label: "Catalogue manager",
    description: "Products, categories, brands, coupons",
    build: (pages) =>
      pick(pages, {
        dashboard: ["read"],
        products: ["read", "create", "update"],
        categories: ["read", "create", "update"],
        brands: ["read", "create", "update"],
        coupons: ["read", "create", "update"],
        orders: ["read"],
      }),
  },
  {
    label: "Marketing",
    description: "Email, banners, bundles",
    build: (pages) =>
      pick(pages, {
        dashboard: ["read"],
        analytics: ["read"],
        email_marketing: ["read", "create", "update"],
        banners: ["read", "create", "update"],
        bundles: ["read", "create", "update"],
        products: ["read"],
        categories: ["read"],
      }),
  },
  { label: "Full access", description: "Everything except managing admins", build: everything },
];

interface AccessMatrixProps {
  pages: CatalogPage[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

export function AccessMatrix({ pages, value, onChange, disabled }: AccessMatrixProps) {
  const selected = useMemo(() => new Set(value), [value]);
  const groups = useMemo(() => {
    const map = new Map<string, CatalogPage[]>();
    pages.forEach((p) => map.set(p.group, [...(map.get(p.group) || []), p]));
    return [...map.entries()];
  }, [pages]);

  const commit = (next: Set<string>) => onChange([...next]);

  const toggle = (page: CatalogPage, action: string, checked: boolean) => {
    const next = new Set(selected);
    const id = `${page.key}:${action}`;
    if (checked) {
      next.add(id);
      if (action !== "read") next.add(`${page.key}:read`); // add/edit/delete need View
    } else {
      next.delete(id);
      if (action === "read") page.actions.forEach((a) => next.delete(`${page.key}:${a}`));
    }
    commit(next);
  };

  const rowAll = (page: CatalogPage) => page.actions.every((a) => selected.has(`${page.key}:${a}`));
  const toggleRow = (page: CatalogPage, checked: boolean) => {
    const next = new Set(selected);
    page.actions.forEach((a) => (checked ? next.add(`${page.key}:${a}`) : next.delete(`${page.key}:${a}`)));
    commit(next);
  };

  const columnAll = (action: string) => {
    const rows = pages.filter((p) => p.actions.includes(action));
    return rows.length > 0 && rows.every((p) => selected.has(`${p.key}:${action}`));
  };
  const toggleColumn = (action: string, checked: boolean) => {
    const next = new Set(selected);
    pages
      .filter((p) => p.actions.includes(action))
      .forEach((p) => {
        const id = `${p.key}:${action}`;
        if (checked) {
          next.add(id);
          if (action !== "read") next.add(`${p.key}:read`);
        } else {
          next.delete(id);
          if (action === "read") p.actions.forEach((a) => next.delete(`${p.key}:${a}`));
        }
      });
    commit(next);
  };

  const pagesWithAccess = pages.filter((p) => selected.has(`${p.key}:read`)).length;

  return (
    <div className="space-y-4">
      {/* Presets */}
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[#9CA3AF]">Quick start</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              title={preset.description}
              className="border-[#E5E7EB] hover:bg-[#F3F7F6]"
              onClick={() => onChange(preset.build(pages))}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      <p className="text-sm text-[#6B7280]">
        Can open <span className="font-semibold text-[#1F2937]">{pagesWithAccess}</span> of {pages.length} pages.
        Anything not ticked stays hidden from this admin.
      </p>

      <div className="overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB]">
              <th className="px-4 py-3 text-left font-medium text-[#4B5563]">Page</th>
              {COLUMNS.map((col) => (
                <th key={col.action} className="w-20 px-2 py-3 text-center font-medium text-[#4B5563]" title={col.hint}>
                  <label className="flex cursor-pointer flex-col items-center gap-1.5">
                    <span>{col.label}</span>
                    <Checkbox
                      disabled={disabled}
                      checked={columnAll(col.action)}
                      onCheckedChange={(c) => toggleColumn(col.action, c === true)}
                      aria-label={`Select all ${col.label}`}
                    />
                  </label>
                </th>
              ))}
              <th className="w-16 px-2 py-3 text-center font-medium text-[#4B5563]">All</th>
            </tr>
          </thead>
          <tbody>
            {groups.map(([group, groupPages]) => (
              <GroupRows key={group} group={group}>
                {groupPages.map((page) => (
                  <tr key={page.key} className="border-b border-[#F3F4F6] last:border-0 hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#1F2937]">{page.label}</p>
                      <p className="text-xs text-[#9CA3AF]">{page.description}</p>
                    </td>
                    {COLUMNS.map((col) => (
                      <td key={col.action} className="px-2 py-3 text-center">
                        {page.actions.includes(col.action) ? (
                          <Checkbox
                            disabled={disabled}
                            checked={selected.has(`${page.key}:${col.action}`)}
                            onCheckedChange={(c) => toggle(page, col.action, c === true)}
                            aria-label={`${col.label} ${page.label}`}
                          />
                        ) : (
                          <span className="text-[#D1D5DB]">—</span>
                        )}
                      </td>
                    ))}
                    <td className="px-2 py-3 text-center">
                      <Checkbox
                        disabled={disabled}
                        checked={rowAll(page)}
                        onCheckedChange={(c) => toggleRow(page, c === true)}
                        aria-label={`All access to ${page.label}`}
                      />
                    </td>
                  </tr>
                ))}
              </GroupRows>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupRows({ group, children }: { group: string; children: React.ReactNode }) {
  return (
    <>
      <tr className={cn("bg-[#F3F7F6]")}>
        <td colSpan={6} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#2E7D32]">
          {group}
        </td>
      </tr>
      {children}
    </>
  );
}
