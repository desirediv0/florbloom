import { Lock, Mail, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/config/features";

export default function PaidFeaturePage({ feature }: { feature: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
        <Lock className="h-8 w-8 text-primary" />
      </div>
      <h1 className="mb-2 text-2xl font-semibold">{feature} is a paid feature</h1>
      <p className="mb-6 max-w-md text-muted-foreground">
        This feature is not enabled on your plan. Please talk to our support
        team to get it activated.
      </p>
      <div className="mb-6 flex flex-col gap-2 text-sm">
        {SUPPORT_EMAIL && (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center justify-center gap-2 hover:underline">
            <Mail className="h-4 w-4" /> {SUPPORT_EMAIL}
          </a>
        )}
        {SUPPORT_PHONE && (
          <a href={`tel:${SUPPORT_PHONE}`} className="flex items-center justify-center gap-2 hover:underline">
            <Phone className="h-4 w-4" /> {SUPPORT_PHONE}
          </a>
        )}
      </div>
      <Button asChild variant="outline">
        <Link to="/dashboard">Back to Dashboard</Link>
      </Button>
    </div>
  );
}
