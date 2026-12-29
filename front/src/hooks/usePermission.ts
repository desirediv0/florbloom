import { useAuth } from "@/context/AuthContext";
import { can } from "@/config/adminPages";

/**
 * What the logged-in admin may do on one admin page (permission key, see config/adminPages.ts).
 * Use it to hide Add / Edit / Delete buttons the admin is not allowed to use
 * (the server enforces the same rules, this just keeps the screen clean).
 */
export function usePermission(page: string) {
  const { admin } = useAuth();
  return {
    canRead: can(admin, page, "read"),
    canCreate: can(admin, page, "create"),
    canUpdate: can(admin, page, "update"),
    canDelete: can(admin, page, "delete"),
  };
}
