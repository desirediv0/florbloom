import { usePermission } from "@/hooks/usePermission";
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useDebounce } from "@/utils/debounce";
import { Skeleton } from "@/components/ui/skeleton";
import { TablePagination } from "@/components/ui/table-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { customerUsers } from "@/api/adminService";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Users,
  Search,
  MoreVertical,
  CheckCircle,
  Edit,
  Trash2,
  Eye,
  AlertTriangle,
  Loader2,
  Ban,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";

// User type definition
interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  isActive: boolean;
  emailVerified: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
}

// User details dialog component
const UserDetailsDialog = ({
  user,
  open,
  onClose,
}: {
  user: User | null;
  open: boolean;
  onClose: () => void;
}) => {
  const { t } = useLanguage();
  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#FFFFFF] border-[#E5E7EB] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-[#1F2937]">
            {t("user_management.dialogs.details.title")}
          </DialogTitle>
          <DialogDescription className="text-[#9CA3AF]">
            {t("user_management.dialogs.details.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.name")}</p>
              <p className="font-medium text-[#1F2937]">
                {user.name || t("user_management.fields.not_provided")}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.email")}</p>
              <p className="font-medium text-[#1F2937]">{user.email}</p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.phone")}</p>
              <p className="font-medium text-[#1F2937]">
                {user.phone || t("user_management.fields.not_provided")}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.email_verified")}</p>
              {user.emailVerified ? (
                <Badge className="bg-[#ECFDF5] text-[#22C55E] border-[#D1FAE5] text-xs font-medium">
                  {t("user_management.status.verified")}
                </Badge>
              ) : (
                <Badge className="bg-[#FEF2F2] text-[#EF4444] border-[#FEE2E2] text-xs font-medium">
                  {t("user_management.status.not_verified")}
                </Badge>
              )}
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.role")}</p>
              <Badge className="bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB] text-xs font-medium">
                {user.role}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.created_at")}</p>
              <p className="font-medium text-[#1F2937]">
                {formatDate(user.createdAt)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-1">{t("user_management.fields.last_updated")}</p>
              <p className="font-medium text-[#1F2937]">
                {formatDate(user.updatedAt)}
              </p>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            className="border-[#E5E7EB] hover:bg-[#F3F7F6]"
            onClick={onClose}
          >
            {t("user_management.dialogs.details.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// Edit user dialog component
const EditUserDialog = ({
  user,
  open,
  onClose,
  onSave,
  isSaving,
}: {
  user: User | null;
  open: boolean;
  onClose: () => void;
  onSave: (
    userId: string,
    data: { name?: string; phone?: string; email?: string }
  ) => void;
  isSaving: boolean;
}) => {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
    }
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      onSave(user.id, formData);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#FFFFFF] border-[#E5E7EB] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-[#1F2937]">
            {t("user_management.dialogs.edit.title")}
          </DialogTitle>
          <DialogDescription className="text-[#9CA3AF]">
            {t("user_management.dialogs.edit.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-5 py-4">
            <div className="space-y-2">
              <label
                htmlFor="name"
                className="block text-sm font-medium text-[#4B5563]"
              >
                {t("user_management.fields.name")}
              </label>
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder={t("user_management.fields.name_placeholder")}
                className="border-[#E5E7EB] focus:border-primary"
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[#4B5563]"
              >
                {t("user_management.fields.email")}
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder={t("user_management.fields.email_placeholder")}
                className="border-[#E5E7EB] focus:border-primary"
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="phone"
                className="block text-sm font-medium text-[#4B5563]"
              >
                {t("user_management.fields.phone")}
              </label>
              <Input
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder={t("user_management.fields.phone_placeholder")}
                className="border-[#E5E7EB] focus:border-primary"
              />
            </div>
          </div>
          <DialogFooter className="gap-3">
            <Button
              variant="outline"
              type="button"
              className="border-[#E5E7EB] hover:bg-[#F3F7F6]"
              onClick={onClose}
            >
              {t("user_management.dialogs.edit.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className=""
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("user_management.dialogs.edit.saving")}
                </>
              ) : (
                t("user_management.dialogs.edit.save")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Delete confirmation dialog
const DeleteConfirmDialog = ({
  open,
  onClose,
  onConfirm,
  isDeleting,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}) => {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#FFFFFF] border-[#E5E7EB] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-[#1F2937]">
            {t("user_management.dialogs.delete.title")}
          </DialogTitle>
          <DialogDescription className="text-[#9CA3AF]">
            {t("user_management.dialogs.delete.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-3">
          <Button
            variant="outline"
            className="border-[#E5E7EB] hover:bg-[#F3F7F6]"
            onClick={onClose}
          >
            {t("user_management.dialogs.delete.cancel") || "Cancel"}
          </Button>
          <Button
            variant="destructive"
            className="bg-[#EF4444] hover:bg-[#DC2626] text-white"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("user_management.dialogs.delete.deleting")}
              </>
            ) : (
              t("user_management.dialogs.delete.confirm")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const initialsOf = (user: User) =>
  (user.name || user.email || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

const PAGE_SIZES = [10, 15, 25, 50];

// Main user management page component
export default function UserManagementPage() {
  const { canUpdate, canDelete } = usePermission("users");
  const { t } = useLanguage();

  // Page, page size and filters live in the URL, so refresh / back button / shared links keep the view.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const limitParam = parseInt(searchParams.get("limit") || "15", 10);
  const perPage = PAGE_SIZES.includes(limitParam) ? limitParam : 15;
  const verifiedFilter = searchParams.get("verified") || ""; // "" | "true" | "false"
  const statusFilter = searchParams.get("status") || ""; // "" | "active" | "inactive"

  const updateParams = (patch: Record<string, string | number | null>, replace = false) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          const v = value === null ? "" : String(value);
          const isDefault = (key === "page" && v === "1") || (key === "limit" && v === "15");
          if (!v || isDefault) next.delete(key);
          else next.set(key, v);
        }
        return next;
      },
      { replace }
    );
  };

  // Data
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [summary, setSummary] = useState({ total: 0, verified: 0, unverified: 0, inactive: 0 });
  const [reloadKey, setReloadKey] = useState(0);

  // Search: typed text is debounced, then mirrored in the URL
  const [searchText, setSearchText] = useState(searchParams.get("search") || "");
  const debouncedSearch = useDebounce(searchText, 400);
  const searchQuery = searchParams.get("search") || "";
  useEffect(() => {
    if (debouncedSearch.trim() === searchQuery) return;
    updateParams({ search: debouncedSearch.trim(), page: 1 }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Dialog / action states
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch whenever the page / filters / search change (stale responses are ignored)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await customerUsers.getUsers({
          page,
          limit: perPage,
          search: searchQuery,
          ...(verifiedFilter && { verified: verifiedFilter }),
          ...(statusFilter && { status: statusFilter }),
        });
        if (cancelled) return;

        if (response.data.success) {
          const data = response.data.data;
          setUsers(
            (data.users || []).map((u: any) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              phone: u.phone,
              isActive: u.isActive,
              // backend returns `otpVerified`; keep `emailVerified` for the dialogs
              emailVerified: u.emailVerified ?? u.otpVerified ?? false,
              role: u.role,
              createdAt: u.createdAt,
              updatedAt: u.updatedAt,
            }))
          );
          setTotalUsers(data.pagination?.total ?? 0);
          if (data.summary) setSummary(data.summary);
        } else {
          setError(response.data.message || t("user_management.messages.fetch_error"));
        }
      } catch (err: any) {
        if (cancelled) return;
        console.error("Error fetching users:", err);
        setError(
          err.response?.data?.message || err.message || t("user_management.messages.fetch_exception")
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, perPage, searchQuery, verifiedFilter, statusFilter, reloadKey]);

  // If the last user of the last page was deleted, step back one page
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(totalUsers / perPage));
    if (!loading && !error && page > lastPage) updateParams({ page: lastPage }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalUsers, loading]);

  const hasFilters = Boolean(searchQuery || verifiedFilter || statusFilter);
  const clearFilters = () => {
    setSearchText("");
    updateParams({ search: null, verified: null, status: null, page: 1 });
  };

  // ---- actions (all hit the real API, then refresh the list) --------------------
  const handleVerifyUser = async (userId: string) => {
    try {
      setBusyUserId(userId);
      const response = await customerUsers.verifyUserEmail(userId);
      if (response.data.success) {
        toast.success(t("user_management.messages.verify_success"));
        setReloadKey((k) => k + 1);
      } else {
        toast.error(response.data.message || t("user_management.messages.verify_error"));
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || t("user_management.messages.verify_exception"));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleActive = async (user: User) => {
    try {
      setBusyUserId(user.id);
      const response = await customerUsers.updateUserStatus(user.id, !user.isActive);
      if (response.data.success) {
        toast.success(user.isActive ? "User deactivated — they can no longer log in" : "User activated");
        setReloadKey((k) => k + 1);
      } else {
        toast.error(response.data.message || "Failed to update status");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Failed to update status");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleEditUser = async (
    userId: string,
    data: { name?: string; phone?: string; email?: string }
  ) => {
    try {
      setIsUpdating(true);
      const response = await customerUsers.updateUserDetails(userId, data);
      if (response.data.success) {
        toast.success(t("user_management.messages.update_success"));
        setEditDialogOpen(false);
        setReloadKey((k) => k + 1);
      } else {
        toast.error(response.data.message || t("user_management.messages.update_error"));
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || t("user_management.messages.update_exception"));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    try {
      setIsDeleting(true);
      const response = await customerUsers.deleteUser(selectedUser.id);
      if (response.data.success) {
        toast.success(t("user_management.messages.delete_success"));
        setDeleteDialogOpen(false);
        setReloadKey((k) => k + 1);
      } else {
        toast.error(response.data.message || t("user_management.messages.delete_error"));
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || t("user_management.messages.delete_exception"));
    } finally {
      setIsDeleting(false);
    }
  };

  const stats = [
    { label: "All customers", value: summary.total, filter: { verified: null, status: null }, active: !verifiedFilter && !statusFilter },
    { label: "Verified", value: summary.verified, filter: { verified: "true", status: null }, active: verifiedFilter === "true" && !statusFilter },
    { label: "Not verified", value: summary.unverified, filter: { verified: "false", status: null }, active: verifiedFilter === "false" && !statusFilter },
    { label: "Deactivated", value: summary.inactive, filter: { verified: null, status: "inactive" }, active: statusFilter === "inactive" && !verifiedFilter },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">
            {t("user_management.title")}
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">{t("user_management.description")}</p>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      {/* Summary cards double as quick filters */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => updateParams({ ...stat.filter, page: 1 })}
            className={`rounded-xl border p-4 text-left transition-colors ${
              stat.active
                ? "border-[#4CAF50] bg-[#E8F5E9]"
                : "border-[#E5E7EB] bg-white hover:bg-[#F3F7F6]"
            }`}
          >
            <p className="text-xs text-[#6B7280]">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold text-[#1F2937]">{stat.value.toLocaleString("en-IN")}</p>
          </button>
        ))}
      </div>

      {/* Search + filters */}
      <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <Input
              type="search"
              placeholder="Search by name, email or phone..."
              className="border-[#E5E7EB] pl-10 focus:border-primary"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            {loading && searchText && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#9CA3AF]" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <select
              value={verifiedFilter}
              onChange={(e) => updateParams({ verified: e.target.value, page: 1 })}
              className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm text-[#1F2937] focus:border-primary focus:outline-none"
              aria-label="Filter by verification"
            >
              <option value="">All verification</option>
              <option value="true">Verified</option>
              <option value="false">Not verified</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => updateParams({ status: e.target.value, page: 1 })}
              className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm text-[#1F2937] focus:border-primary focus:outline-none"
              aria-label="Filter by status"
            >
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters} className="text-[#4B5563] hover:text-[#1F2937]">
              <X className="mr-1 h-4 w-4" /> {t("user_management.clear")}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <CardContent className="p-0">
          {error ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#FEF2F2]">
                <AlertTriangle className="h-8 w-8 text-[#EF4444]" />
              </div>
              <p className="mb-1.5 text-lg font-semibold text-[#1F2937]">{t("user_management.error_title")}</p>
              <p className="mb-6 max-w-sm px-4 text-[#9CA3AF]">{error}</p>
              <Button onClick={() => setReloadKey((k) => k + 1)}>{t("user_management.try_again")}</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#F9FAFB] hover:bg-[#F9FAFB]">
                  <TableHead className="min-w-[220px] pl-4 sm:pl-6">Customer</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Joined</TableHead>
                  <TableHead className="w-14 pr-4 text-right sm:pr-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && users.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={`sk-${i}`}>
                      <TableCell className="pl-4 sm:pl-6">
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-10 w-10 rounded-full" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-3 w-44" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                      <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell className="pr-4 sm:pr-6"><Skeleton className="ml-auto h-8 w-8" /></TableCell>
                    </TableRow>
                  ))
                ) : users.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="py-16">
                      <div className="flex flex-col items-center text-center">
                        <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#F3F4F6]">
                          <Users className="h-8 w-8 text-[#9CA3AF]" />
                        </div>
                        <h3 className="mb-1.5 text-lg font-semibold text-[#1F2937]">{t("user_management.no_users")}</h3>
                        {hasFilters && (
                          <>
                            <p className="mb-5 max-w-sm text-sm text-[#9CA3AF]">{t("user_management.no_users_desc")}</p>
                            <Button variant="outline" className="border-[#E5E7EB]" onClick={clearFilters}>
                              {t("user_management.clear_search")}
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow
                      key={user.id}
                      className={`transition-colors hover:bg-[#F3F7F6] ${loading ? "opacity-60" : ""}`}
                    >
                      <TableCell className="pl-4 sm:pl-6">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#E8F5E9] text-sm font-semibold text-[#2E7D32]">
                            {initialsOf(user)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#1F2937]">{user.name || "—"}</p>
                            <p className="truncate text-sm text-[#9CA3AF]">{user.email}</p>
                            {/* phone / joined are separate columns on wide screens */}
                            <p className="truncate text-xs text-[#9CA3AF] md:hidden">
                              {user.phone || "No phone"} · {formatDate(user.createdAt).split(",")[0]}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-[#4B5563] md:table-cell">{user.phone || "—"}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          {user.emailVerified ? (
                            <Badge className="border-[#D1FAE5] bg-[#ECFDF5] text-xs font-medium text-[#16A34A]">
                              <CheckCircle className="mr-1 h-3 w-3" />
                              {t("user_management.status.verified")}
                            </Badge>
                          ) : (
                            <Badge className="border-[#FEF3C7] bg-[#FFFBEB] text-xs font-medium text-[#D97706]">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              {t("user_management.status.not_verified")}
                            </Badge>
                          )}
                          {!user.isActive && (
                            <Badge className="border-[#FEE2E2] bg-[#FEF2F2] text-xs font-medium text-[#DC2626]">
                              <Ban className="mr-1 h-3 w-3" />
                              Deactivated
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-sm text-[#6B7280] lg:table-cell">
                        {formatDate(user.createdAt)}
                      </TableCell>
                      <TableCell className="pr-4 text-right sm:pr-6">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              className="h-9 w-9 p-0 hover:bg-[#F3F4F6]"
                              disabled={busyUserId === user.id}
                              aria-label="Open actions"
                            >
                              {busyUserId === user.id ? (
                                <Loader2 className="h-4 w-4 animate-spin text-[#4B5563]" />
                              ) : (
                                <MoreVertical className="h-4 w-4 text-[#4B5563]" />
                              )}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="border-[#E5E7EB] bg-white shadow-lg">
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedUser(user);
                                setViewDialogOpen(true);
                              }}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              {t("user_management.actions.view_details")}
                            </DropdownMenuItem>
                            {canUpdate && (
<DropdownMenuItem
                              onClick={() => {
                                setSelectedUser(user);
                                setEditDialogOpen(true);
                              }}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              {t("user_management.actions.edit")}
                            </DropdownMenuItem>
)}
                            {!user.emailVerified && canUpdate && (
<DropdownMenuItem onClick={() => handleVerifyUser(user.id)}>
                                <CheckCircle className="mr-2 h-4 w-4" />
                                {t("user_management.actions.verify_email")}
                              </DropdownMenuItem>
                            )}
                            {canUpdate && (
<DropdownMenuItem onClick={() => handleToggleActive(user)}>
                              {user.isActive ? (
                                <>
                                  <Ban className="mr-2 h-4 w-4" /> Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="mr-2 h-4 w-4" /> Activate
                                </>
                              )}
                            </DropdownMenuItem>
)}
                            {canDelete && (
<DropdownMenuItem
                              className="text-[#EF4444] focus:text-[#EF4444]"
                              onClick={() => {
                                setSelectedUser(user);
                                setDeleteDialogOpen(true);
                              }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              {t("user_management.actions.delete")}
                            </DropdownMenuItem>
)}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {!error && (
            <TablePagination
              page={page}
              pageSize={perPage}
              total={totalUsers}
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

      <UserDetailsDialog user={selectedUser} open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} />

      <EditUserDialog
        user={selectedUser}
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        onSave={handleEditUser}
        isSaving={isUpdating}
      />

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteUser}
        isDeleting={isDeleting}
      />
    </div>
  );
}
