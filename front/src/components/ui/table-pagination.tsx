import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TablePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  disabled?: boolean;
  className?: string;
}

// 1 … 4 5 [6] 7 8 … 20  (always shows first, last and a window around the current page)
const getPageItems = (page: number, totalPages: number): Array<number | "…"> => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const items: Array<number | "…"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) items.push("…");
  for (let p = start; p <= end; p++) items.push(p);
  if (end < totalPages - 1) items.push("…");
  items.push(totalPages);
  return items;
};

export function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  disabled = false,
  className,
}: TablePaginationProps) {
  if (total <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), totalPages);
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);

  const go = (p: number) => {
    if (disabled || p < 1 || p > totalPages || p === current) return;
    onPageChange(p);
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#F3F7F6] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-4 text-sm text-[#6B7280]">
        <span>
          Showing <span className="font-medium text-[#1F2937]">{from}</span>–
          <span className="font-medium text-[#1F2937]">{to}</span> of{" "}
          <span className="font-medium text-[#1F2937]">{total}</span>
        </span>
        {onPageSizeChange && (
          <label className="flex items-center gap-2">
            <span>Rows per page</span>
            <select
              value={pageSize}
              disabled={disabled}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2 text-sm text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          className="border-[#E5E7EB] hover:bg-white"
          onClick={() => go(current - 1)}
          disabled={disabled || current === 1}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>

        <div className="hidden items-center gap-1 sm:flex">
          {getPageItems(current, totalPages).map((item, idx) =>
            item === "…" ? (
              <span key={`gap-${idx}`} className="px-2 text-sm text-[#9CA3AF]">
                …
              </span>
            ) : (
              <Button
                key={item}
                variant={item === current ? "default" : "outline"}
                size="sm"
                className={cn(
                  "h-8 min-w-8 px-2",
                  item !== current && "border-[#E5E7EB] hover:bg-white"
                )}
                onClick={() => go(item)}
                disabled={disabled}
                aria-current={item === current ? "page" : undefined}
              >
                {item}
              </Button>
            )
          )}
        </div>
        <span className="px-2 text-sm text-[#6B7280] sm:hidden">
          {current} / {totalPages}
        </span>

        <Button
          variant="outline"
          size="sm"
          className="border-[#E5E7EB] hover:bg-white"
          onClick={() => go(current + 1)}
          disabled={disabled || current === totalPages}
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
