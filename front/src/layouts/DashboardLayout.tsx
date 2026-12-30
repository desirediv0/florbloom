import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation, Navigate, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import {
  BadgeCheck,
  Gift,
  PenLine,
  Search,
  Lock,
  ShieldCheck,
  History,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Tags,
  LogOut,
  Menu,
  X,
  Tag,
  FileText,
  Plus,
  Ticket,
  Mail,
  MessageSquare,
  HelpCircle,
  CreditCard,
  RotateCcw,
  ChevronDown,
  Circle,
  Settings,
  Layers,
  Eye,
  Truck,
  Video,
  Shield,
  Sparkles,
  Building2,
  PartyPopper,
  CalendarHeart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeRender } from "@/components/SafeRender";
import InventoryAlertNotification from "@/components/ui/InventoryAlertNotification";
import { useLanguage } from "@/context/LanguageContext";
import { getLockedFeature } from "@/config/features";
import { can as canAccess, checkRouteAccess, firstAccessiblePath, isReadOnlyFormPath, PageAction } from "@/config/adminPages";
import PaidFeaturePage from "@/pages/PaidFeaturePage";

interface NavItemProps {
  href: string;
  icon: ReactNode;
  title: string;
  onClick?: () => void;
  hasPermission: boolean;
}

const NavItem = ({
  href,
  icon,
  title,
  onClick,
  hasPermission = true,
}: NavItemProps) => {
  const location = useLocation();
  const isActive =
    location.pathname === href || location.pathname.startsWith(`${href}/`);

  if (!hasPermission) return null;
  const locked = !!getLockedFeature(href);

  return (
    <Link
      to={href}
      onClick={onClick}
      className={cn(
        "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
        isActive
          ? "bg-[#E8F5E9] text-[#2E7D32] font-semibold"
          : "text-white hover:bg-[#0d4d52] font-medium",
        locked && !isActive && "opacity-50 cursor-not-allowed"
      )}
    >
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-0.5 bg-[#2E7D32] rounded-r-full" />
      )}
      <span className="flex shrink-0 items-center justify-center text-[1.125rem]">
        {icon}
      </span>
      <span className="text-sm font-medium flex-1">{title}</span>
      {locked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Paid feature" />}
    </Link>
  );
};

interface CollapsibleNavItemProps {
  title: string;
  icon: ReactNode;
  children: Array<{
    href: string;
    title: string;
    icon?: ReactNode;
    hasPermission: boolean;
  }>;
  isOpen: boolean;
  onToggle: () => void;
  onClick?: () => void;
}

const CollapsibleNavItem = ({
  title,
  icon,
  children,
  isOpen,
  onToggle,
  onClick,
}: CollapsibleNavItemProps) => {
  const location = useLocation();
  const hasActiveChild = children.some(
    (child) =>
      child.hasPermission &&
      (location.pathname === child.href ||
        location.pathname.startsWith(`${child.href}/`))
  );

  // Only the most specific matching child is highlighted (so "/product-quiz" is not
  // also active while on "/product-quiz/analytics").
  const activeHref = children
    .filter((c) => c.hasPermission && (location.pathname === c.href || location.pathname.startsWith(`${c.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  // Locked only when EVERY item inside is locked (one working item keeps the group normal)
  const groupLocked = children.length > 0 && children.every((ch) => !!getLockedFeature(ch.href));

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    onToggle();
  };

  return (
    <div className="flex flex-col">
      <button
        onClick={handleToggle}
        className={cn(
          "relative flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm transition-all w-full text-left",
          hasActiveChild
            ? "bg-[#E8F5E9] text-[#2E7D32] font-semibold"
            : "text-white hover:bg-[#0d4d52] font-medium",
          groupLocked && !hasActiveChild && "opacity-50"
        )}
      >
        <div className="flex items-center gap-3 flex-1">
          <span className="flex shrink-0 items-center justify-center text-[1.125rem]">
            {icon}
          </span>
          <span className="text-sm font-medium">{title}</span>
          {groupLocked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Paid feature" />}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 transition-transform duration-300 ease-in-out flex-shrink-0",
            isOpen ? "rotate-180" : "rotate-0",
            hasActiveChild ? "text-[#2E7D32]" : "text-white"
          )}
        />
      </button>
      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          isOpen ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="flex flex-col gap-0.5 pl-4 mt-1">
          {children.map((child) => {
            if (!child.hasPermission) return null;
            const isActive = child.href === activeHref;
            const childLocked = !!getLockedFeature(child.href);

            return (
              <Link
                key={child.href}
                to={child.href}
                onClick={onClick}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                  isActive
                    ? "bg-[#E8F5E9] text-[#2E7D32] font-medium"
                    : "text-[#cbd5e1] hover:bg-[#0d4d52] hover:text-white font-normal",
                  childLocked && !isActive && "opacity-50 cursor-not-allowed"
                )}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-0.5 bg-[#2E7D32] rounded-r-full" />
                )}
                <span className={cn(
                  "flex shrink-0 items-center justify-center text-[0.875rem]",
                  isActive ? "text-[#2E7D32]" : "text-[#94a3b8]"
                )}>
                  {child.icon || (
                    <Circle className="h-2 w-2 fill-current" />
                  )}
                </span>
                <span className="text-sm flex-1">{child.title}</span>
                {childLocked && <Lock className="h-3 w-3 shrink-0 text-amber-300" aria-label="Paid feature" />}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};

type NavLeaf = {
  href: string;
  title: string;
  icon?: ReactNode;
  hasPermission: boolean;
};

type NavEntry =
  | { kind: "item"; href: string; title: string; icon: ReactNode; hasPermission: boolean }
  | { kind: "group"; id: string; title: string; icon: ReactNode; children: NavLeaf[] };

type NavSection = { label?: string; entries: NavEntry[] };

const ICON = "h-[1.125rem] w-[1.125rem]";
const SUB = "h-3 w-3";

/**
 * Single source of truth for the admin sidebar (used by desktop AND mobile).
 * Order = how the store owner works day to day: daily work first, then
 * marketing, special/paid features, customer care, and settings last.
 */
const buildNavSections = (
  admin: { role?: string; permissions?: string[] } | null,
  t: (key: string) => string
): NavSection[] => {
  // Page permissions: "<page key>:<action>" (see config/adminPages.ts). Super Admin sees everything.
  const can = (page: string, action: PageAction = "read") => canAccess(admin as any, page, action);
  const superOnly = admin?.role === "SUPER_ADMIN";
  return [
    {
      entries: [
        { kind: "item", href: "/dashboard", title: t("nav.dashboard"), icon: <LayoutDashboard className={ICON} />, hasPermission: can("dashboard") },
      ],
    },
    {
      label: "Store",
      entries: [
        {
          kind: "group", id: "orders", title: t("nav.orders"), icon: <ShoppingCart className={ICON} />,
          children: [
            { href: "/orders", title: t("nav.all_orders"), hasPermission: can("orders") },
            { href: "/return-requests", title: t("nav.return_requests"), icon: <RotateCcw className={SUB} />, hasPermission: can("orders") },
            { href: "/corporate-enquiries", title: "Corporate Enquiries", icon: <Building2 className={SUB} />, hasPermission: can("contact") },
            { href: "/decor-enquiries", title: "Decor Enquiries", icon: <PartyPopper className={SUB} />, hasPermission: can("contact") },
            { href: "/subscriptions", title: "Flower Subscriptions", icon: <CalendarHeart className={SUB} />, hasPermission: can("orders") },
            { href: "/delivery", title: "Delivery & Pincodes", icon: <Truck className={SUB} />, hasPermission: can("delivery") },
            { href: "/coupons", title: t("nav.coupons"), icon: <Ticket className={SUB} />, hasPermission: can("coupons") },
          ],
        },
        {
          kind: "group", id: "products", title: t("nav.products"), icon: <Package className={ICON} />,
          children: [
            { href: "/products", title: t("nav.all_products"), hasPermission: can("products") },
            { href: "/add-ons", title: "Add-ons", icon: <Gift className={SUB} />, hasPermission: can("products") },
            { href: "/badges", title: "Badges", icon: <BadgeCheck className={SUB} />, hasPermission: can("products") },
            { href: "/personalisation", title: "Personalisation", icon: <PenLine className={SUB} />, hasPermission: can("products") },
            { href: "/popular-searches", title: "Popular searches", icon: <Search className={SUB} />, hasPermission: can("products") },
            { href: "/products/new", title: t("nav.add_product"), hasPermission: can("products", "create") },
            { href: "/products/bulk", title: "Bulk Add / Edit", hasPermission: can("products", "create") || can("products", "update") },
            { href: "/brands", title: t("nav.brands"), icon: <Tags className={SUB} />, hasPermission: can("brands") },
            { href: "/categories", title: t("nav.categories"), icon: <Tags className={SUB} />, hasPermission: can("categories") },
            { href: "/attributes", title: t("nav.attributes"), icon: <Tag className={SUB} />, hasPermission: can("products") },
          ],
        },
        {
          kind: "group", id: "users", title: "Customers", icon: <Users className={ICON} />,
          children: [
            { href: "/users", title: t("nav.users"), hasPermission: can("users") },
            { href: "/partner", title: t("nav.partners"), icon: <Users className={SUB} />, hasPermission: can("partners") },
            { href: "/newsletter-subscribers", title: "Newsletter Subscribers", icon: <Mail className={SUB} />, hasPermission: can("users") },
          ],
        },
      ],
    },
    {
      label: "Marketing",
      entries: [
        {
          kind: "group", id: "marketing", title: "Marketing", icon: <Mail className={ICON} />,
          children: [
            { href: "/email-marketing", title: "Email Marketing", icon: <Mail className={SUB} />, hasPermission: can("email_marketing") },
            { href: "/video-reels", title: "Video Reels", icon: <Video className={SUB} />, hasPermission: can("banners") },
            { href: "/bundles", title: "Bundle Management", icon: <Layers className={SUB} />, hasPermission: can("bundles") },
            { href: "/checkout-recommendations", title: "Checkout Recommendations", icon: <Sparkles className={SUB} />, hasPermission: can("products") },
            { href: "/tracking-settings", title: "Tracking & Verification", icon: <Eye className={SUB} />, hasPermission: can("settings") },
          ],
        },
        {
          kind: "group", id: "blog", title: "Blog", icon: <FileText className={ICON} />,
          children: [
            { href: "/blog/posts", title: "All Posts", icon: <FileText className={SUB} />, hasPermission: can("blog") },
            { href: "/blog/posts/new", title: "New Post", icon: <Plus className={SUB} />, hasPermission: can("blog", "create") },
            { href: "/blog/categories", title: "Categories", icon: <Layers className={SUB} />, hasPermission: can("blog") },
            { href: "/blog/pages", title: "SEO Pages", icon: <FileText className={SUB} />, hasPermission: can("blog") },
            { href: "/blog/tags", title: "Tags", icon: <Tag className={SUB} />, hasPermission: can("blog") },
          ],
        },
      ],
    },
    {
      label: "Premium Features",
      entries: [
        {
          kind: "group", id: "premium", title: "Premium Features", icon: <Sparkles className={ICON} />,
          children: [
            { href: "/product-quiz", title: "Finder: Dashboard", icon: <Sparkles className={SUB} />, hasPermission: can("product_quiz") },
            { href: "/product-quiz/questions", title: "Finder: Questions", icon: <HelpCircle className={SUB} />, hasPermission: can("product_quiz") },
            { href: "/product-quiz/rules", title: "Finder: Rules", icon: <Layers className={SUB} />, hasPermission: can("product_quiz") },
            { href: "/product-quiz/analytics", title: "Finder: Analytics", icon: <Eye className={SUB} />, hasPermission: can("product_quiz") },
            { href: "/product-quiz/responses", title: "Finder: Responses", icon: <MessageSquare className={SUB} />, hasPermission: can("product_quiz") },
            { href: "/secret-access", title: "Secret: Dashboard", icon: <Shield className={SUB} />, hasPermission: can("secret_access") },
            { href: "/secret-access/pending", title: "Secret: Pending Orders", icon: <Shield className={SUB} />, hasPermission: can("secret_access") },
            { href: "/secret-access/issued", title: "Secret: Issued Codes", icon: <Shield className={SUB} />, hasPermission: can("secret_access") },
          ],
        },
      ],
    },
    {
      label: "Customer Care",
      entries: [
        {
          kind: "group", id: "support", title: t("nav.support"), icon: <HelpCircle className={ICON} />,
          children: [
            { href: "/contact-management", title: t("nav.contact"), icon: <Mail className={SUB} />, hasPermission: can("contact") },
            { href: "/reviews-management", title: t("nav.reviews"), icon: <MessageSquare className={SUB} />, hasPermission: can("reviews") },
            { href: "/faq-management", title: t("nav.faq"), icon: <HelpCircle className={SUB} />, hasPermission: can("faqs") },
          ],
        },
      ],
    },
    {
      label: "Settings",
      entries: [
        {
          kind: "group", id: "settings", title: t("nav.settings"), icon: <Settings className={ICON} />,
          children: [
            { href: "/notification-settings", title: "Login, OTP & Notifications", icon: <Mail className={SUB} />, hasPermission: can("settings") },
            { href: "/quickbooks", title: "QuickBooks", icon: <CreditCard className={SUB} />, hasPermission: can("settings") },
            { href: "/payment-settings", title: t("nav.payment"), icon: <CreditCard className={SUB} />, hasPermission: can("settings") },
            { href: "/payment-gateway-settings", title: t("nav.gateway_keys"), icon: <CreditCard className={SUB} />, hasPermission: can("settings") },
            { href: "/shipping-settings", title: "Shipping & Couriers", icon: <Truck className={SUB} />, hasPermission: can("settings") },
            { href: "/invoice-settings", title: "Invoices", icon: <Truck className={SUB} />, hasPermission: can("settings") },
            { href: "/price-visibility-settings", title: t("nav.price_visibility"), icon: <Eye className={SUB} />, hasPermission: can("settings") },
            { href: "/moq-settings", title: t("nav.moq"), icon: <Settings className={SUB} />, hasPermission: can("settings") },
            { href: "/pricing-slabs", title: t("nav.pricing_slabs"), icon: <Layers className={SUB} />, hasPermission: can("settings") },
            { href: "/settings", title: t("nav.language"), icon: <Settings className={SUB} />, hasPermission: can("settings") },
          ],
        },
      ],
    },
    {
      // Only Super Admins see this section
      label: "Team & Access",
      entries: [
        { kind: "item", href: "/admins", title: "Admins & Access", icon: <ShieldCheck className={ICON} />, hasPermission: superOnly },
        { kind: "item", href: "/activity-log", title: "Activity Report", icon: <History className={ICON} />, hasPermission: superOnly },
      ],
    },
  ];
};

const SidebarNav = ({
  admin,
  onNavigate,
}: {
  admin: { role?: string; permissions?: string[] } | null;
  onNavigate?: () => void;
}) => {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const sections = buildNavSections(admin, t);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  // Accordion: open the group that owns the current page (none on plain pages).
  useEffect(() => {
    let found: string | null = null;
    for (const section of sections) {
      for (const entry of section.entries) {
        if (entry.kind === "group" && entry.children.some((c) => pathname.startsWith(c.href))) {
          found = entry.id;
        }
      }
    }
    setOpenGroup(found);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className="flex flex-col gap-0.5">
      {sections.map((section, i) => {
        // Hide a heading if every entry under it is hidden by permissions.
        const visible = section.entries.some((e) =>
          e.kind === "item" ? e.hasPermission : e.children.some((c) => c.hasPermission)
        );
        if (!visible) return null;
        return (
          <div key={section.label ?? i} className="flex flex-col gap-0.5">
            {section.label && (
              <div className="mt-4 mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">
                {section.label}
              </div>
            )}
            {section.entries.map((entry) =>
              entry.kind === "item" ? (
                <NavItem
                  key={entry.href}
                  href={entry.href}
                  icon={entry.icon}
                  title={entry.title}
                  hasPermission={entry.hasPermission}
                  onClick={onNavigate}
                />
              ) : entry.children.some((c) => c.hasPermission) ? (
                <CollapsibleNavItem
                  key={entry.id}
                  title={entry.title}
                  icon={entry.icon}
                  isOpen={openGroup === entry.id}
                  onToggle={() => setOpenGroup((cur) => (cur === entry.id ? null : entry.id))}
                  onClick={onNavigate}
                  children={entry.children}
                />
              ) : null
            )}
          </div>
        );
      })}
    </div>
  );
};


function NoAccess({ reason, landing }: { reason: "denied" | "super_only"; landing: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#FEF2F2]">
        <ShieldCheck className="h-8 w-8 text-[#EF4444]" />
      </div>
      <h1 className="mb-2 text-2xl font-semibold">You don&apos;t have access to this page</h1>
      <p className="mb-6 max-w-md text-muted-foreground">
        {reason === "super_only"
          ? "This page is only for Super Admins."
          : "Your account hasn't been given permission to use this page. Ask your Super Admin to enable it."}
      </p>
      <Button asChild>
        <Link to={landing}>Go to a page you can use</Link>
      </Button>
    </div>
  );
}

export default function DashboardLayout() {
  const { admin, isAuthenticated, logout, isLoading } = useAuth();
  const { t } = useLanguage();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const lockedFeature = getLockedFeature(location.pathname);
  const routeAccess = checkRouteAccess(admin, location.pathname);
  const landingPath = firstAccessiblePath(admin);
  const readOnlyForm = routeAccess === "allowed" && isReadOnlyFormPath(admin, location.pathname);

  // Prevent body scrolling
  useEffect(() => {
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "unset";
      document.documentElement.style.overflow = "unset";
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          <p className="mt-4 text-lg text-muted-foreground">{t("admin.loading")}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  // No Dashboard access: open the first page this admin can use instead of an empty screen
  if (routeAccess === "denied" && location.pathname === "/dashboard" && landingPath !== "/dashboard" && landingPath !== "/help") {
    return <Navigate to={landingPath} replace />;
  }

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-full w-[240px] flex-col bg-[#0A3B3F]    z-30 flex-shrink-0">
        <div className="flex h-16 items-center   px-4">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 font-semibold text-[#dde7f4] text-base"
          >
            <Package className="h-5 w-5 text-[#4CAF50]" />
            <span>{t("admin.admin_dashboard")}</span>
          </Link>
        </div>
        <nav className="flex-1 p-3 overflow-y-auto scrollbar-hide">
          <SafeRender>
            <SidebarNav admin={admin} onNavigate={undefined} />
          </SafeRender>
        </nav>
        <div className="  p-4 bg-[#0A3B3F]">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eff5ff] text-[#202021] font-medium text-sm">
              {admin?.firstName?.charAt(0) || admin?.email?.charAt(0) || "U"}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-medium text-[#eff5ff] truncate">
                {admin?.firstName
                  ? `${admin.firstName} ${admin.lastName}`
                  : admin?.email}
              </span>
              <span className="text-xs text-[#eff5ff] capitalize">
                {admin?.role === "SUPER_ADMIN"
                  ? t("admin.role.super_admin")
                  : admin?.role === "ADMIN"
                    ? t("admin.role.admin")
                    : t("admin.role.user")}
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start  hover:bg-[#F3F4F6] hover:text-[#1F2937] text-sm h-9"
            onClick={logout}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>{t("admin.logout")}</span>
          </Button>
        </div>
      </aside>

      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1F2937]/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={toggleMobileMenu}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[240px] transform bg-[#0A3B3F] transition-transform duration-300 ease-in-out lg:hidden flex flex-col h-full shadow-xl",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between   px-4">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 font-semibold text-[#dde7f4] text-base"
            onClick={toggleMobileMenu}
          >
            <Package className="h-5 w-5 text-[#4CAF50]" />
            <span>{t("admin.admin_dashboard")}</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="hover:bg-[#F3F4F6] hover:text-[#202021] text-[#eff5ff]"
            onClick={toggleMobileMenu}
          >
            <X className="h-5 w-5 " />
          </Button>
        </div>
        <nav className="flex-1 p-3 pb-20 overflow-y-auto scrollbar-hide">
          <SafeRender>
            <SidebarNav admin={admin} onNavigate={toggleMobileMenu} />
          </SafeRender>
        </nav>
        <div className="  p-4 bg-[#0A3B3F]">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eff5ff] text-[#202021] font-medium text-sm">
              {admin?.firstName?.charAt(0) || admin?.email?.charAt(0) || "U"}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-medium text-[#eff5ff] truncate">
                {admin?.firstName
                  ? `${admin.firstName} ${admin.lastName}`
                  : admin?.email}
              </span>
              <span className="text-xs text-[#eff5ff] capitalize">
                {admin?.role === "SUPER_ADMIN"
                  ? t("admin.role.super_admin")
                  : admin?.role === "ADMIN"
                    ? t("admin.role.admin")
                    : t("admin.role.user")}
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start  hover:bg-[#F3F4F6] hover:text-[#1F2937] text-sm h-9"
            onClick={() => {
              toggleMobileMenu();
              logout();
            }}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>{t("admin.logout")}</span>
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex w-full flex-col flex-1 min-h-0 lg:ml-[240px]">
        {/* Topbar */}
        <header className="flex lg:hidden h-16 items-center justify-between  px-4 lg:px-6 bg-[#0A3B3F] sticky top-0 z-20">
          <div className="flex items-center lg:hidden">
            <Button
              variant="ghost"
              size="icon"
              className="mr-2 hover:bg-[#eff5ff] hover:text-[#202021] text-[#eff5ff]"
              onClick={toggleMobileMenu}
            >
              <Menu className="h-5 w-5 " />
            </Button>
            <span className="text-sm font-semibold text-[#eff5ff]">{t("admin.admin_dashboard")}</span>
          </div>

          {/* Inventory Alerts - Desktop */}
          <div className="hidden md:block flex-1 max-w-md">
            <SafeRender>
              <InventoryAlertNotification />
            </SafeRender>
          </div>

          {/* User Menu */}
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-[#eff5ff] lg:inline-block">
              {admin?.firstName
                ? `${admin.firstName} ${admin.lastName}`
                : admin?.email}
            </span>
            <Button variant="ghost" size="icon" onClick={logout} className="hover:bg-[#202021] hover:text-[#eff5ff] text-[#eff5ff]">
              <LogOut className="h-5 w-5 text-[#eff5ff]" />
            </Button>
          </div>
        </header>

        {/* Mobile Alert Bar */}
        <div className="lg:hidden">
          <SafeRender>
            <InventoryAlertNotification />
          </SafeRender>
        </div>

        {/* Main content area */}
        <main className="flex-1 overflow-y-auto bg-[#F3F7F6] p-4 lg:p-8">
          {routeAccess !== "allowed" ? (
            <NoAccess reason={routeAccess} landing={landingPath} />
          ) : lockedFeature ? (
            <PaidFeaturePage feature={lockedFeature} />
          ) : readOnlyForm ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-sm text-[#92400E]">
                <Lock className="h-4 w-4 flex-shrink-0" />
                View only: you can see these settings but not change them.
              </div>
              {/* a disabled fieldset switches off every input and button inside it */}
              <fieldset disabled className="contents">
                <Outlet />
              </fieldset>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
