import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../i18n";
import { Select } from "./Select";

export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
  onPageSizeChange,
}: PaginationProps) {
  const { t } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const getPageNumbers = (): (number | "...")[] => {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    const nums: (number | "...")[] = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(pages - 1, page + 1);
    if (start > 2) nums.push("...");
    for (let i = start; i <= end; i++) nums.push(i);
    if (end < pages - 1) nums.push("...");
    nums.push(pages);
    return nums;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
      <div className="flex flex-col xs:flex-row items-center gap-2 sm:gap-3">
        <span className="text-[var(--color-muted)] text-center sm:text-left">
          {t("list.total", { n: total, page, pages })}
        </span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-[var(--color-muted)]">
            <span className="whitespace-nowrap">{t("list.page_size")}</span>
            <Select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="!min-h-9"
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>
      <div className="flex items-center gap-1 flex-wrap justify-center">
        <button
          type="button"
          disabled={page <= 1}
          aria-label="Previous page"
          className="p-2 rounded-lg border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-surface)] min-h-9 min-w-9 flex items-center justify-center"
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {getPageNumbers().map((n, i) =>
          n === "..." ? (
            <span key={`dots-${i}`} className="px-1 text-[var(--color-muted)]">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className={`min-w-9 min-h-9 py-1 px-2 rounded-lg text-sm ${
                n === page
                  ? "bg-[var(--color-accent)] text-[#14151c] font-medium"
                  : "border border-[var(--color-border)] hover:bg-[var(--color-surface)]"
              }`}
            >
              {n}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={page >= pages}
          aria-label="Next page"
          className="p-2 rounded-lg border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-surface)] min-h-9 min-w-9 flex items-center justify-center"
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
