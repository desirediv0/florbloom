import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertTriangle,
  Ban,
  Copy,
  History,
  KeyRound,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { team, TeamAdmin } from "@/api/adminService";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";

const errorText = (err: any, fallback: string) => err?.response?.data?.message || err?.message || fallback;

const generatePassword = () => {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "@#$%&*!?"];
  const all = sets.join("");
  const rand = (max: number) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % max;
  };
  const chars = sets.map((s) => s[rand(s.length)]);
  while (chars.length < 12) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

const initials = (a: TeamAdmin) =>
  `${a.firstName?.[0] || ""}${a.lastName && a.lastName !== "-" ? a.lastName[0] : ""}`.toUpperCase() ||
  a.email[0].toUpperCase();

export default function AdminsPage() {
  const navigate = useNavigate();
  const { admin: me } = useAuth();

  const [admins, setAdmins] = useState<TeamAdmin[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [resetFor, setResetFor] = useState<TeamAdmin | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);

  const [deleteFor, setDeleteFor] = useState<TeamAdmin | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [adminsRes, catalogRes] = await Promise.all([team.listAdmins(), team.getCatalog()]);
      setAdmins(adminsRes.data?.data?.admins || []);
      setLabels(
        Object.fromEntries((catalogRes.data?.data?.pages || []).map((p: any) => [p.key, p.label]))
      );
    } catch (err: any) {
      setError(errorText(err, "Failed to load admins"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pagesOf = (a: TeamAdmin) =>
    [...new Set(a.permissions.filter((p) => p.endsWith(":read")).map((p) => p.split(":")[0]))];

  const stats = useMemo(
    () => ({
      total: admins.length,
      active: admins.filter((a) => a.isActive).length,
      supers: admins.filter((a) => a.role === "SUPER_ADMIN").length,
    }),
    [admins]
  );

  const toggleActive = async (a: TeamAdmin) => {
    try {
      setBusyId(a.id);
      await team.updateAdmin(a.id, { isActive: !a.isActive });
      toast.success(a.isActive ? `${a.firstName} can no longer log in` : `${a.firstName} can log in again`);
      load();
    } catch (err: any) {
      toast.error(errorText(err, "Failed to update"));
    } finally {
      setBusyId(null);
    }
  };

  const handleReset = async () => {
    if (!resetFor) return;
    if (newPassword.length < 8) return toast.error("Password must be at least 8 characters");
    try {
      setResetting(true);
      await team.resetPassword(resetFor.id, newPassword);
      toast.success("Password updated — share it with the admin");
      setResetFor(null);
    } catch (err: any) {
      toast.error(errorText(err, "Failed to reset password"));
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteFor) return;
    try {
      setDeleting(true);
      await team.deleteAdmin(deleteFor.id);
      toast.success("Admin deleted");
      setDeleteFor(null);
      load();
    } catch (err: any) {
      toast.error(errorText(err, "Failed to delete"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">Admins &amp; Access</h1>
            <p className="mt-1.5 text-sm text-[#9CA3AF]">
              Create logins for your team and choose which pages each person can use.
            </p>
          </div>
          <div className="flex gap-2 self-start sm:self-auto">
            <Button variant="outline" asChild>
              <Link to="/activity-log">
                <History className="mr-2 h-4 w-4" /> Activity report
              </Link>
            </Button>
            <Button asChild>
              <Link to="/admins/new">
                <Plus className="mr-2 h-4 w-4" /> Add admin
              </Link>
            </Button>
          </div>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total admins", value: stats.total },
          { label: "Can log in", value: stats.active },
          { label: "Super admins", value: stats.supers },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-[#E5E7EB] bg-white p-4">
            <p className="text-xs text-[#6B7280]">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold text-[#1F2937]">{loading ? "–" : s.value}</p>
          </div>
        ))}
      </div>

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
                  <TableHead className="min-w-[220px] pl-4 sm:pl-6">Admin</TableHead>
                  <TableHead className="hidden md:table-cell">Can open</TableHead>
                  <TableHead className="hidden lg:table-cell">Last login</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-14 pr-4 text-right sm:pr-6">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell className="pl-4 sm:pl-6">
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-10 w-10 rounded-full" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-3 w-44" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-40" /></TableCell>
                      <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                      <TableCell className="pr-4 sm:pr-6"><Skeleton className="ml-auto h-8 w-8" /></TableCell>
                    </TableRow>
                  ))
                ) : admins.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="py-16 text-center">
                      <Users className="mx-auto mb-3 h-8 w-8 text-[#9CA3AF]" />
                      <p className="font-medium text-[#1F2937]">No admins yet</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  admins.map((a) => {
                    const isSelf = a.id === me?.id;
                    const isSuper = a.role === "SUPER_ADMIN";
                    const pages = pagesOf(a);
                    return (
                      <TableRow key={a.id} className={`hover:bg-[#F3F7F6] ${a.isActive ? "" : "opacity-60"}`}>
                        <TableCell className="pl-4 sm:pl-6">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#E8F5E9] text-sm font-semibold text-[#2E7D32]">
                              {initials(a)}
                            </div>
                            <div className="min-w-0">
                              <p className="flex items-center gap-2 truncate font-medium text-[#1F2937]">
                                {a.firstName} {a.lastName !== "-" && a.lastName}
                                {isSelf && <span className="text-xs font-normal text-[#9CA3AF]">(you)</span>}
                              </p>
                              <p className="truncate text-sm text-[#9CA3AF]">{a.email}</p>
                              <p className="mt-0.5 text-xs text-[#9CA3AF] md:hidden">
                                {isSuper ? "All pages" : `${a.pageCount} pages`}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {isSuper ? (
                            <Badge className="border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]">
                              <ShieldCheck className="mr-1 h-3 w-3" /> Super Admin · everything
                            </Badge>
                          ) : pages.length === 0 ? (
                            <span className="text-sm text-[#9CA3AF]">No pages yet</span>
                          ) : (
                            <div className="flex max-w-xs flex-wrap gap-1">
                              {pages.slice(0, 3).map((p) => (
                                <Badge key={p} className="border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563]">
                                  {labels[p] || p}
                                </Badge>
                              ))}
                              {pages.length > 3 && (
                                <Badge className="border-[#E5E7EB] bg-white text-[#6B7280]">+{pages.length - 3} more</Badge>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-sm text-[#6B7280] lg:table-cell">
                          {a.lastLogin ? formatDate(a.lastLogin) : "Never"}
                        </TableCell>
                        <TableCell>
                          {a.isActive ? (
                            <Badge className="border-[#D1FAE5] bg-[#ECFDF5] text-[#16A34A]">Active</Badge>
                          ) : (
                            <Badge className="border-[#FEE2E2] bg-[#FEF2F2] text-[#DC2626]">Blocked</Badge>
                          )}
                        </TableCell>
                        <TableCell className="pr-4 text-right sm:pr-6">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-9 w-9 p-0" disabled={busyId === a.id} aria-label="Actions">
                                {busyId === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52 border-[#E5E7EB] bg-white shadow-lg">
                              <DropdownMenuItem onClick={() => navigate(`/admins/permissions/${a.id}`)}>
                                <Pencil className="mr-2 h-4 w-4" /> {isSuper ? "Edit details" : "Edit details & access"}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => navigate(`/activity-log?adminId=${a.id}`)}>
                                <History className="mr-2 h-4 w-4" /> View activity
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setResetFor(a);
                                  setNewPassword(generatePassword());
                                }}
                              >
                                <KeyRound className="mr-2 h-4 w-4" /> Reset password
                              </DropdownMenuItem>
                              {!isSuper && !isSelf && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => toggleActive(a)}>
                                    {a.isActive ? (
                                      <>
                                        <Ban className="mr-2 h-4 w-4" /> Block login
                                      </>
                                    ) : (
                                      <>
                                        <UserCheck className="mr-2 h-4 w-4" /> Allow login
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem className="text-[#EF4444] focus:text-[#EF4444]" onClick={() => setDeleteFor(a)}>
                                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Reset password */}
      <Dialog open={!!resetFor} onOpenChange={(open) => !resetting && !open && setResetFor(null)}>
        <DialogContent className="max-w-md border-[#E5E7EB] bg-white">
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              Set a new password for {resetFor?.firstName} ({resetFor?.email}). Copy it and share it with them.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-password">New password</Label>
            <div className="flex gap-2">
              <Input
                id="new-password"
                className="font-mono"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={() => setNewPassword(generatePassword())} aria-label="Generate">
                <Wand2 className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-label="Copy"
                onClick={() => navigator.clipboard.writeText(newPassword).then(() => toast.success("Password copied"))}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-[#9CA3AF]">At least 8 characters.</p>
          </div>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setResetFor(null)} disabled={resetting}>
              Cancel
            </Button>
            <Button onClick={handleReset} disabled={resetting}>
              {resetting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save new password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={!!deleteFor} onOpenChange={(open) => !deleting && !open && setDeleteFor(null)}>
        <DialogContent className="max-w-md border-[#E5E7EB] bg-white">
          <DialogHeader>
            <DialogTitle>Delete {deleteFor?.firstName}?</DialogTitle>
            <DialogDescription>
              This removes the login permanently. Their past actions stay in the activity report. To keep the account but
              stop them logging in, use &quot;Block login&quot; instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setDeleteFor(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button className="bg-[#EF4444] text-white hover:bg-[#DC2626]" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
