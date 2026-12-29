import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { reviews } from "@/api/adminService";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Settings { timing: "DELIVERED" | "LATER" | "MANUAL"; delayDays: number | string; subject: string; message: string }

const TIMINGS = [
  { key: "DELIVERED", label: "With the Delivered email", text: "The review links are part of that email, so the customer gets one email." },
  { key: "LATER", label: "Some days after delivery", text: "Sent as its own email. Applies to orders you mark Delivered from now on." },
  { key: "MANUAL", label: "Only when I send it", text: "Open a delivered order and press Send Review Request." },
] as const;

/** When the review email goes out, and what it says */
export default function ReviewEmailSettings({ canUpdate, onClose }: { canUpdate: boolean; onClose: () => void }) {
  const [data, setData] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Settings>) => setData((d) => d && { ...d, ...patch });

  useEffect(() => {
    reviews.getReviewEmail().then((r) => setData(r.data.data)).catch(() => setFailed(true));
  }, []);

  const save = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await reviews.saveReviewEmail({ ...data, delayDays: Number(data.delayDays) });
      toast.success("Review email saved");
      onClose();
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Could not save the review email");
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Review email</DialogTitle>
          <DialogDescription>Asks customers to review what they ordered. Products they already reviewed are left out.</DialogDescription>
        </DialogHeader>
        {failed && <p className="text-sm text-destructive">The settings could not be loaded. Close this and try again.</p>}
        {!data && !failed && <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin" />}
        {data && (
          <fieldset disabled={!canUpdate || busy} className="space-y-5">
            <div role="radiogroup" aria-label="When to send it" className="space-y-2">
              {TIMINGS.map((t) => (
                <label key={t.key} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${data.timing === t.key ? "border-primary bg-muted/50" : ""}`}>
                  <input type="radio" name="review-timing" className="mt-1 accent-primary" checked={data.timing === t.key} onChange={() => set({ timing: t.key })} />
                  <span>
                    <span className="block text-sm font-medium">{t.label}</span>
                    <span className="block text-sm text-muted-foreground">{t.text}</span>
                  </span>
                </label>
              ))}
            </div>
            {data.timing === "LATER" && (
              <div className="space-y-1">
                <Label htmlFor="review-days">Days after delivery</Label>
                <Input id="review-days" type="number" min={1} max={60} className="w-28" value={data.delayDays} onChange={(e) => set({ delayDays: e.target.value })} />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="review-subject">Subject</Label>
              <Input id="review-subject" maxLength={150} value={data.subject} onChange={(e) => set({ subject: e.target.value })} />
              {data.timing === "DELIVERED" && <p className="text-sm text-muted-foreground">Used when you send it from an order. The Delivered email keeps its own subject.</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="review-message">Message</Label>
              <Textarea id="review-message" rows={5} maxLength={1000} value={data.message} onChange={(e) => set({ message: e.target.value })} />
              <p className="text-sm text-muted-foreground">
                The products and their review buttons come below it. You can write {"{name}"} and {"{order_number}"}. Empty a box to go back to the standard text.
              </p>
            </div>
          </fieldset>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{canUpdate ? "Cancel" : "Close"}</Button>
          {canUpdate && <Button onClick={save} disabled={!data || busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
