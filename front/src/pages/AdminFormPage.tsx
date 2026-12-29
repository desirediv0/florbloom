import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { team } from "@/api/adminService";
import { AccessMatrix, CatalogPage } from "@/components/AccessMatrix";

// 12 characters, no look-alikes (0/O, 1/l/I), always has upper, lower, digit and a symbol
const generatePassword = () => {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!?";
  const all = upper + lower + digits + symbols;
  const rand = (max: number) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % max;
  };
  const chars = [upper, lower, digits, symbols].map((set) => set[rand(set.length)]);
  while (chars.length < 12) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

const errorText = (err: any, fallback: string) => err?.response?.data?.message || err?.message || fallback;

const copy = async (text: string, label: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  } catch {
    toast.error("Couldn't copy — select and copy it manually");
  }
};

export default function AdminFormPage({ mode }: { mode: "create" | "edit" }) {
  const navigate = useNavigate();
  const { adminId } = useParams();

  const [pages, setPages] = useState<CatalogPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [permissions, setPermissions] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(true);
  const [isSuper, setIsSuper] = useState(false);

  // shown once after creating an admin
  const [created, setCreated] = useState<{ email: string; password: string; name: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const catalogRes = await team.getCatalog();
        if (cancelled) return;
        setPages(catalogRes.data?.data?.pages || []);

        if (mode === "edit" && adminId) {
          const res = await team.getAdmin(adminId);
          if (cancelled) return;
          const a = res.data?.data?.admin;
          setForm({
            firstName: a.firstName || "",
            lastName: a.lastName === "-" ? "" : a.lastName || "",
            email: a.email || "",
            password: "",
          });
          setPermissions(a.permissions || []);
          setIsSuper(a.role === "SUPER_ADMIN");
        } else {
          setForm((f) => ({ ...f, password: generatePassword() }));
        }
      } catch (err: any) {
        if (!cancelled) setLoadError(errorText(err, "Failed to load"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [mode, adminId]);

  const handleSave = async () => {
    setFormError(null);
    if (!form.firstName.trim()) return setFormError("Please enter a first name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setFormError("Please enter a valid email address");
    if (mode === "create" && form.password.length < 8) return setFormError("Password must be at least 8 characters");
    if (!isSuper && permissions.length === 0 && mode === "create") {
      return setFormError("Pick at least one page this admin can open (or choose a Quick start)");
    }

    try {
      setSaving(true);
      if (mode === "create") {
        await team.createAdmin({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          password: form.password,
          permissions,
        });
        setCreated({
          email: form.email.trim().toLowerCase(),
          password: form.password,
          name: `${form.firstName} ${form.lastName}`.trim(),
        });
      } else if (adminId) {
        await team.updateAdmin(adminId, {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          ...(isSuper ? {} : { permissions }),
        });
        toast.success("Admin updated");
        navigate("/admins");
      }
    } catch (err: any) {
      setFormError(errorText(err, "Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  // ---------------- credentials screen (after create) ----------------
  if (created) {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <Card className="rounded-xl border-[#D1FAE5] bg-[#ECFDF5]">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#16A34A] text-white">
                <Check className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-[#166534]">Admin created</p>
                <p className="text-sm text-[#166534]/80">Share these login details with {created.name || "them"}.</p>
              </div>
            </div>

            {[
              { label: "Email", value: created.email },
              { label: "Password", value: created.password },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <Label className="text-xs text-[#166534]">{row.label}</Label>
                <div className="flex gap-2">
                  <Input readOnly value={row.value} className="bg-white font-mono" onFocus={(e) => e.target.select()} />
                  <Button type="button" variant="outline" className="bg-white" onClick={() => copy(row.value, row.label)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}

            <div className="flex gap-2 rounded-lg bg-[#FEF3C7] p-3 text-sm text-[#92400E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>
                The password is shown only now. You can set a new one any time from the Admins list (Reset password).
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                variant="outline"
                className="bg-white"
                onClick={() => copy(`Email: ${created.email}\nPassword: ${created.password}`, "Login details")}
              >
                <Copy className="mr-2 h-4 w-4" /> Copy both
              </Button>
              <Button onClick={() => navigate("/admins")}>Done</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ---------------- form ----------------
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link to="/admins" className="inline-flex items-center text-sm text-[#6B7280] hover:text-[#1F2937]">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to admins
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F2937] sm:text-3xl">
            {mode === "create" ? "Add admin" : "Edit admin & access"}
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            {mode === "create"
              ? "Create a login and choose exactly which pages this person can use."
              : "Change the details or the pages this person can use. Changes apply on their next click."}
          </p>
        </div>
        <div className="h-px bg-[#E5E7EB]" />
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : loadError ? (
        <Card className="rounded-xl border-[#FEE2E2]">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertTriangle className="h-8 w-8 text-[#EF4444]" />
            <p className="text-sm text-[#9CA3AF]">{loadError}</p>
            <Button onClick={() => navigate(0)}>Try again</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <CardHeader>
              <CardTitle className="text-lg">Login details</CardTitle>
              <CardDescription>The admin signs in with this email and password.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First name *</Label>
                  <Input id="firstName" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last name</Label>
                  <Input id="lastName" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="off"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              {mode === "create" && (
                <div className="space-y-2">
                  <Label htmlFor="password">Password *</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="pr-10 font-mono"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563]"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <Button type="button" variant="outline" onClick={() => setForm({ ...form, password: generatePassword() })}>
                      <Wand2 className="mr-2 h-4 w-4" /> Generate
                    </Button>
                    <Button type="button" variant="outline" onClick={() => copy(form.password, "Password")} aria-label="Copy password">
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-[#9CA3AF]">At least 8 characters. You will see it again on the next screen to share it.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="h-5 w-5 text-[#2E7D32]" /> Page access
              </CardTitle>
              <CardDescription>
                <b>View</b> = can open the page · <b>Add</b> = can create new · <b>Edit</b> = can change · <b>Delete</b> = can remove.
                Pages left unticked are hidden from this admin.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isSuper ? (
                <div className="flex items-center gap-2 rounded-lg bg-[#F3F7F6] p-4 text-sm text-[#2E7D32]">
                  <ShieldCheck className="h-5 w-5" /> Super Admins always have access to everything.
                </div>
              ) : (
                <AccessMatrix pages={pages} value={permissions} onChange={setPermissions} disabled={saving} />
              )}
            </CardContent>
          </Card>

          {formError && (
            <div className="flex gap-2 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => navigate("/admins")} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "create" ? "Create admin" : "Save changes"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
