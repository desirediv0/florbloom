import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TablePagination } from "@/components/ui/table-pagination";
import {
  AlertTriangle,
  ArrowLeft,
  History,
  LogIn,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { ActivityLogEntry, team, TeamAdmin } from "@/api/adminService";
import { useDebounce } from "@/utils/debounce";

interface Summary {
  todayChanges: number;
  weekChanges: number;
  activeToday: number;
  deniedWeek: number;
  byAction: Record<string, number>;
  byAdmin: { adminId: string | null; name: string; email: string; count: number }[];
  resources: { key: string; label: string }[];
}

const ACTIONS: Record<string, { label: string; className: string; icon: typeof Plus }> = {
  CREATE: { label: "Added", className: "border-[#D1FAE5] bg-[#ECFDF5] text-[#16A34A]", icon: Plus },
  UPDATE: { label: "Edited", className: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]", icon: Pencil },
  DELETE: { label: "Deleted", className: "border-[#FEE2E2] bg-[#FEF2F2] text-[#DC2626]", icon: Trash2 },
  LOGIN: { label: "Logged in", className: "border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563]", icon: LogIn },
  DENIED: { label: "Blocked", className: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]", icon: ShieldAlert },
};

const PAGE_SIZES = [25, 50, 100];

const dateTime = (iso: string) => {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  };
};

const ago = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
};

export default function ActivityLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const limitParam = parseInt(searchParams.get("limit") || "25", 10);
  const limit = PAGE_SIZES.includes(limitParam) ? limitParam : 25;
  const adminId = searchParams.get("adminId") || "";
  const action = searchParams.get("action") || "";
  const resource = searchParams.get("resource") || "";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const searchQuery = searchParams.get("search") || "";

  const updateParams = (patch: Record<string, string | number | null>, replace = false) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          const v = value === null ? "" : String(value);
          const isDefault = (key === "page" && v === "1") || (key === "limit" && v === "25");
          if (!v || isDefault) next.delete(key);
          else next.set(key, v);
        }
        return next;
      },
      { replace }
    );
  };

  const [summary, setSummary] = useState<Summary | null>(null);
  const [admins, setAdmins] = useState<TeamAdmin[]>([]);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ActivityLogEntry | null>(null);

  const [searchText, setSearchText] = useState(searchQuery);
  const debouncedSearch = useDebounce(searchText, 400);
  useEffect(() => {
    if (debouncedSearch.trim() === searchQuery) return;
    updateParams({ search: debouncedSearch.trim(), page: 1 }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // filters + summary (once)
  useEffect(() => {
    team.getActivitySummary().then((r) => setSummary(r.data?.data || null)).catch(() => undefined);
    team.listAdmins().then((r) => setAdmins(r.data?.data?.admins || [])).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await team.getActivity({
        page,
        limit,
        ...(adminId && { adminId }),
        ...(action && { action }),
        ...(resource && { resource }),
        ...(from && { from }),
        ...(to && { to }),
        ...(searchQuery && { search: searchQuery }),
      });
      setLogs(res.data?.data?.logs || []);
      setTotal(res.data?.data?.pagination?.total || 0);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load activity");
    } finally {
      setLoading(false);
    }
  }, [page, limit, adminId, action, resource, from, to, searchQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const hasFilters = !!(adminId || action || resource || from || to || searchQuery);
  const clearFilters = () => {
    setSearchText("");
    updateParams({ adminId: null, action: null, resource: null, from: null, to: null, search: null, page: 1 });
  };

  const selectClass =
    "h-10 w-full rounded-md border border-[#E5E7EB] bg-white px-3 text-sm text-[#1F2937] focus:border-primary focus:outline-none";

  const statCards = [
    { label: "Changes today", value: summary?.todayChanges },
    { label: "Changes this week", value: summary?.weekChanges },
    { label: "Admins active today", value: summary?.activeToday },
    { label: "Blocked attempts (7 days)", value: summary?.deniedWeek },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link to="/admins" className="inline-flex items-center text-sm text-[#6B7280] hover:text-[#1F2937]">
          <ArrowLeft className="mr-1 h-4 w-4" /> Admins &amp; Access
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">Activity report</h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            Who did what, on which page, and when. Every add, edit, delete and login is recorded.
          </p>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <p className="text-xs text-[#6B7280]">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold text-[#1F2937]">{s.value ?? "–"}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <CardContent className="space-y-3 p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <Input
              placeholder="Search by admin, product name, coupon code, email…"
              className="border-[#E5E7EB] pl-10"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <select className={selectClass} value={adminId} onChange={(e) => updateParams({ adminId: e.target.value, page: 1 })} aria-label="Admin">
              <option value="">All admins</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.firstName} {a.lastName !== "-" ? a.lastName : ""}
                </option>
              ))}
            </select>
            <select className={selectClass} value={action} onChange={(e) => updateParams({ action: e.target.value, page: 1 })} aria-label="What they did">
              <option value="">Everything they did</option>
              <option value="CREATE">Added new</option>
              <option value="UPDATE">Edited / updated</option>
              <option value="DELETE">Deleted</option>
              <option value="LOGIN">Logged in</option>
              <option value="DENIED">Blocked attempts</option>
            </select>
            <select className={selectClass} value={resource} onChange={(e) => updateParams({ resource: e.target.value, page: 1 })} aria-label="Page">
              <option value="">All pages</option>
              {(summary?.resources || []).map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9CA3AF]">From</span>
              <Input type="date" value={from} max={to || undefined} onChange={(e) => updateParams({ from: e.target.value, page: 1 })} />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9CA3AF]">To</span>
              <Input type="date" value={to} min={from || undefined} onChange={(e) => updateParams({ to: e.target.value, page: 1 })} />
            </div>
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="mr-1 h-4 w-4" /> Clear all filters
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Log */}
      <Card className="overflow-hidden rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <CardContent className="p-0">
          {error ? (
            <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
              <AlertTriangle className="h-8 w-8 text-[#EF4444]" />
              <p className="text-sm text-[#9CA3AF]">{error}</p>
              <Button onClick={load}>Try again</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#F9FAFB] hover:bg-[#F9FAFB]">
                  <TableHead className="pl-4 sm:pl-6">When</TableHead>
                  <TableHead>Admin</TableHead>
                  <TableHead>What happened</TableHead>
                  <TableHead className="hidden lg:table-cell">Page</TableHead>
                  <TableHead className="hidden xl:table-cell pr-6">IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && logs.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell className="pl-4 sm:pl-6"><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-56" /></TableCell>
                      <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell className="hidden xl:table-cell"><Skeleton className="h-4 w-20" /></TableCell>
                    </TableRow>
                  ))
                ) : logs.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="py-16">
                      <div className="flex flex-col items-center text-center">
                        <History className="mb-3 h-8 w-8 text-[#9CA3AF]" />
                        <p className="font-medium text-[#1F2937]">{hasFilters ? "Nothing matches these filters" : "No activity recorded yet"}</p>
                        {!hasFilters && (
                          <p className="mt-1 max-w-sm text-sm text-[#9CA3AF]">
                            Changes made from now on (adding, editing, deleting, logins) will appear here.
                          </p>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => {
                    const meta = ACTIONS[log.action] || { label: log.action, className: "", icon: History };
                    const Icon = meta.icon;
                    const t = dateTime(log.createdAt);
                    return (
                      <TableRow
                        key={log.id}
                        className={`cursor-pointer hover:bg-[#F3F7F6] ${loading ? "opacity-60" : ""}`}
                        onClick={() => setSelected(log)}
                      >
                        <TableCell className="whitespace-nowrap pl-4 sm:pl-6">
                          <p className="text-sm font-medium text-[#1F2937]">{t.time}</p>
                          <p className="text-xs text-[#9CA3AF]">
                            {t.date} · {ago(log.createdAt)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="whitespace-nowrap text-sm font-medium text-[#1F2937]">{log.adminName}</p>
                          <p className="hidden text-xs text-[#9CA3AF] sm:block">{log.adminEmail}</p>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <Badge className={meta.className}>
                              <Icon className="mr-1 h-3 w-3" />
                              {meta.label}
                            </Badge>
                            <p className="max-w-md text-sm text-[#4B5563]">{log.description}</p>
                          </div>
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-sm text-[#4B5563] lg:table-cell">
                          {log.resourceLabel || log.resource}
                        </TableCell>
                        <TableCell className="hidden pr-6 text-xs text-[#9CA3AF] xl:table-cell">{log.ipAddress || "—"}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}

          {!error && (
            <TablePagination
              page={page}
              pageSize={limit}
              total={total}
              disabled={loading}
              pageSizeOptions={PAGE_SIZES}
              onPageChange={(pg) => {
                updateParams({ page: pg });
                document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onPageSizeChange={(size) => updateParams({ limit: size, page: 1 })}
            />
          )}
        </CardContent>
      </Card>

      {/* Details */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg border-[#E5E7EB] bg-white p-4 sm:p-6">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.description}</DialogTitle>
                <DialogDescription>
                  {selected.adminName} · {dateTime(selected.createdAt).date}, {dateTime(selected.createdAt).time}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-sm">
                {[
                  ["Admin", `${selected.adminName} (${selected.adminEmail})`],
                  ["Role", selected.adminRole === "SUPER_ADMIN" ? "Super Admin" : "Admin"],
                  ["Page", selected.resourceLabel || selected.resource],
                  ["Item", selected.entityName || selected.entityId || "—"],
                  ["Result", selected.statusCode ? `${selected.statusCode} ${selected.statusCode < 400 ? "(done)" : "(blocked)"}` : "—"],
                  ["IP address", selected.ipAddress || "—"],
                  ["Request", selected.method && selected.path ? `${selected.method} ${selected.path}` : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-[#9CA3AF]">{k}</dt>
                    <dd className="break-words text-[#1F2937]">{v}</dd>
                  </div>
                ))}
              </dl>
              {selected.details && Object.keys(selected.details).length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium text-[#9CA3AF]">What was sent (passwords and keys are hidden)</p>
                  <pre className="max-h-56 overflow-auto rounded-lg bg-[#F3F4F6] p-3 text-xs text-[#374151]">
                    {JSON.stringify(selected.details, null, 2)}
                  </pre>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
