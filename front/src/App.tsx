import PartnerPage from "./pages/partner";
import PartnerDetailsPage from "./pages/PartnerDetailsPage";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Toaster } from "sonner";
import DashboardLayout from "./layouts/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ProductsPage from "./pages/ProductsPage";
import OrdersPage from "./pages/OrdersPage";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import CategoriesPage from "./pages/CategoriesPage";
import AttributesPage from "./pages/AttributesPage";
import AttributeValuesPage from "./pages/AttributeValuesPage";
import CouponsPage from "./pages/CouponsPage";
import AdminsPage from "./pages/AdminsPage";
import AdminFormPage from "./pages/AdminFormPage";
import ActivityLogPage from "./pages/ActivityLogPage";
import ContactManagementPage from "./pages/ContactManagementPage";
import ReviewsManagementPage from "./pages/ReviewsManagementPage";
import FAQManagementPage from "./pages/FAQManagementPage";
import FAQCreatePage from "./pages/FAQCreatePage";
import NotFoundPage from "./pages/NotFoundPage";
import { ErrorBoundary } from "./components/ErrorBoundary";
import ProductDetailPage from "./pages/ProductDetailPage";
import ProductCreatePage from "./pages/ProductCreatePage";
import BulkProductsPage from "./pages/BulkProductsPage";
import { useAuth } from "./context/AuthContext";
import { Resource, Action } from "./types/admin";
import { AlertCircle } from "lucide-react";
import { Card, CardContent } from "./components/ui/card";
import UserManagementPage from "./pages/UserManagementPage";
import AnalyticsDashboard from "@/pages/AnalyticsDashboard";
import BrandsPage from "./pages/BrandsPage";
import ProductSectionsPage from "./pages/ProductSections";
import DeliveryPage from "./pages/DeliveryPage";
import SubscriptionsPage from "./pages/SubscriptionsPage";
import AddOnsPage from "./pages/AddOnsPage";
import BadgesPage from "./pages/BadgesPage";
import PersonalisationPage from "./pages/PersonalisationPage";
import PopularSearchesPage from "./pages/PopularSearchesPage";
import CheckoutRecommendationsPage from "./pages/CheckoutRecommendationsPage";
import BannersPage from "./pages/BannersPage";
import VideoReelsPage from "./pages/VideoReelsPage";
import BundleCampaignsPage from "./pages/BundleCampaignsPage";
import BundleCampaignCreatePage from "./pages/BundleCampaignCreatePage";
import BundleCampaignEditPage from "./pages/BundleCampaignEditPage";
import SecretAccessDashboardPage from "./pages/SecretAccessDashboardPage";
import SecretAccessPendingPage from "./pages/SecretAccessPendingPage";
import SecretAccessListPage from "./pages/SecretAccessListPage";
import PaymentSettingsPage from "./pages/PaymentSettingsPage";
import PriceVisibilitySettingsPage from "./pages/PriceVisibilitySettingsPage";
import FlashSalesPage from "./pages/FlashSalesPage";
import ReferralsPage from "./pages/ReferralsPage";
import ReturnRequestsPage from "./pages/ReturnRequestsPage";
import MOQSettingsPage from "./pages/MOQSettingsPage";
import PricingSlabsPage from "./pages/PricingSlabsPage";
import PaymentGatewaySettingsPage from "./pages/PaymentGatewaySettingsPage";
import InvoiceSettingsPage from "./pages/InvoiceSettingsPage";
import EmailMarketingPage from "./pages/EmailMarketingPage";
import AdminHelpPage from "./pages/AdminHelpPage";
import SettingsPage from "./pages/SettingsPage";
import SeoPagesPage from "./pages/SeoPagesPage";
import SeoPageFormPage from "./pages/SeoPageFormPage";
import ShippingCouriersPage from "./pages/ShippingCouriersPage";
import NotificationSettingsPage from "./pages/NotificationSettingsPage";
import QuickBooksPage from "./pages/QuickBooksPage";
import TrackingSettingsPage from "./pages/TrackingSettingsPage";
import BlogPostsPage from "./pages/BlogPostsPage";
import BlogPostFormPage from "./pages/BlogPostFormPage";
import BlogTaxonomyPage from "./pages/BlogTaxonomyPage";
import ProductQuizDashboardPage from "./pages/ProductQuizDashboardPage";
import ProductQuizQuestionsPage from "./pages/ProductQuizQuestionsPage";
import ProductQuizRulesPage from "./pages/ProductQuizRulesPage";
import ProductQuizAnalyticsPage from "./pages/ProductQuizAnalyticsPage";
import ProductQuizResponsesPage from "./pages/ProductQuizResponsesPage";
import NewsletterSubscribersPage from "./pages/NewsletterSubscribersPage";
import { LanguageProvider } from "./context/LanguageContext";

// Protected Route Component
const ProtectedRoute = ({
  children,
  superAdminOnly = false,
}: {
  children: React.ReactNode;
  resource?: Resource;
  action?: Action;
  superAdminOnly?: boolean;
}) => {
  const { admin, isAuthenticated } = useAuth();

  // Not authenticated at all
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Super admin only route
  if (superAdminOnly && admin?.role !== "SUPER_ADMIN") {
    return (
      <Card className="bg-red-50 border-red-200">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-10 w-10 text-red-600" />
            <div>
              <h3 className="text-lg font-medium text-red-800">
                Access Denied
              </h3>
              <p className="text-red-700">
                This page is only accessible to Super Administrators.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Page permissions are checked centrally in DashboardLayout (config/adminPages.ts)

  return <>{children}</>;
};

const App = () => {
  return (
    <AuthProvider>
      <LanguageProvider>
        <Routes>
          {/* Public routes */}
          <Route
            path="/login"
            element={<LoginPage />}
            errorElement={<ErrorBoundary />}
          />

          {/* Authenticated routes with DashboardLayout */}
          <Route
            path="/"
            element={<DashboardLayout />}
            errorElement={<ErrorBoundary />}
          >
            <Route index element={<Navigate to="/dashboard" replace />} />

            <Route
              path="dashboard"
              element={
                <ProtectedRoute
                  resource={Resource.DASHBOARD}
                  action={Action.READ}
                >
                  <DashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="dashboard/analytics"
              element={
                <ProtectedRoute
                  resource={Resource.ANALYTICS}
                  action={Action.READ}
                >
                  <AnalyticsDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="products"
              element={
                <ProtectedRoute resource={Resource.PRODUCTS} action={Action.READ}>
                  <ProductsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="products/new"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.CREATE}
                >
                  <ProductCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="products/bulk"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.READ}
                >
                  <BulkProductsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="products/edit/:id"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <ProductsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="products/:id"
              element={
                <ProtectedRoute resource={Resource.PRODUCTS} action={Action.READ}>
                  <ProductDetailPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="orders"
              element={
                <ProtectedRoute resource={Resource.ORDERS} action={Action.READ}>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="orders/:id"
              element={
                <ProtectedRoute resource={Resource.ORDERS} action={Action.READ}>
                  <OrderDetailsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="categories"
              element={
                <ProtectedRoute
                  resource={Resource.CATEGORIES}
                  action={Action.READ}
                >
                  <CategoriesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="categories/new"
              element={
                <ProtectedRoute
                  resource={Resource.CATEGORIES}
                  action={Action.CREATE}
                >
                  <CategoriesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="categories/:id"
              element={
                <ProtectedRoute
                  resource={Resource.CATEGORIES}
                  action={Action.UPDATE}
                >
                  <CategoriesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attributes"
              element={
                <ProtectedRoute resource={Resource.PRODUCTS} action={Action.READ}>
                  <AttributesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attributes/new"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.CREATE}
                >
                  <AttributesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attributes/:id"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <AttributesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attributes/:attributeId/values"
              element={
                <ProtectedRoute resource={Resource.PRODUCTS} action={Action.READ}>
                  <AttributeValuesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attributes/:attributeId/values/new"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.CREATE}
                >
                  <AttributeValuesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attributes/:attributeId/attribute-values/:id"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <AttributeValuesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="attribute-values/:id/edit"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <AttributeValuesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="coupons"
              element={
                <ProtectedRoute resource={Resource.COUPONS} action={Action.READ}>
                  <CouponsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="coupons/new"
              element={
                <ProtectedRoute
                  resource={Resource.COUPONS}
                  action={Action.CREATE}
                >
                  <CouponsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="coupons/:id"
              element={
                <ProtectedRoute
                  resource={Resource.COUPONS}
                  action={Action.UPDATE}
                >
                  <CouponsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="payment-settings"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.UPDATE}
                >
                  <PaymentSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="price-visibility-settings"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.UPDATE}
                >
                  <PriceVisibilitySettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="payment-gateway-settings"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.UPDATE}
                >
                  <PaymentGatewaySettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="invoice-settings"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.UPDATE}
                >
                  <InvoiceSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="shipping-settings"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.UPDATE}
                >
                  <ShippingCouriersPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="shiprocket-settings"
              element={
                <Navigate to="/shipping-settings?tab=shiprocket" replace />
              }
            />

            <Route
              path="delhivery-settings"
              element={
                <Navigate to="/shipping-settings?tab=delhivery" replace />
              }
            />

            <Route
              path="courier-settings"
              element={
                <Navigate to="/shipping-settings?tab=bluedart" replace />
              }
            />

            <Route
              path="email-marketing"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.CREATE}
                >
                  <EmailMarketingPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="newsletter-subscribers"
              element={
                <ProtectedRoute
                  resource={Resource.USERS}
                  action={Action.READ}
                >
                  <NewsletterSubscribersPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="flash-sales"
              element={
                <ProtectedRoute resource={Resource.PRODUCTS} action={Action.READ}>
                  <FlashSalesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="flash-sales/new"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.CREATE}
                >
                  <FlashSalesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="flash-sales/:id"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <FlashSalesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="bundles"
              element={
                <ProtectedRoute resource={Resource.BUNDLES} action={Action.READ}>
                  <BundleCampaignsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="bundles/new"
              element={
                <ProtectedRoute
                  resource={Resource.BUNDLES}
                  action={Action.CREATE}
                >
                  <BundleCampaignCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="bundles/edit/:id"
              element={
                <ProtectedRoute
                  resource={Resource.BUNDLES}
                  action={Action.UPDATE}
                >
                  <BundleCampaignEditPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="secret-access"
              element={
                <ProtectedRoute resource={Resource.USERS} action={Action.READ}>
                  <SecretAccessDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="secret-access/pending"
              element={
                <ProtectedRoute resource={Resource.USERS} action={Action.READ}>
                  <SecretAccessPendingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="secret-access/issued"
              element={
                <ProtectedRoute resource={Resource.USERS} action={Action.READ}>
                  <SecretAccessListPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog"
              element={
                <ProtectedRoute>
                  <Navigate to="/blog/posts" replace />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/posts"
              element={
                <ProtectedRoute>
                  <BlogPostsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/posts/new"
              element={
                <ProtectedRoute>
                  <BlogPostFormPage mode="create" />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/posts/edit/:id"
              element={
                <ProtectedRoute>
                  <BlogPostFormPage mode="edit" />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/categories"
              element={
                <ProtectedRoute>
                  <BlogTaxonomyPage kind="category" />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/tags"
              element={
                <ProtectedRoute>
                  <BlogTaxonomyPage kind="tag" />
                </ProtectedRoute>
              }
            />

            <Route
              path="notification-settings"
              element={
                <ProtectedRoute>
                  <NotificationSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="quickbooks"
              element={
                <ProtectedRoute>
                  <QuickBooksPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/pages"
              element={
                <ProtectedRoute>
                  <SeoPagesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/pages/new"
              element={
                <ProtectedRoute>
                  <SeoPageFormPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="blog/pages/edit/:id"
              element={
                <ProtectedRoute>
                  <SeoPageFormPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="tracking-settings"
              element={
                <ProtectedRoute>
                  <TrackingSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="moq-settings"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <MOQSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="pricing-slabs"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <PricingSlabsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="settings"
              element={
                <ProtectedRoute
                  resource={Resource.SETTINGS}
                  action={Action.UPDATE}
                >
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="referrals"
              element={
                <ProtectedRoute resource={Resource.USERS} action={Action.READ}>
                  <ReferralsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="return-requests"
              element={
                <ProtectedRoute resource={Resource.ORDERS} action={Action.READ}>
                  <ReturnRequestsPage />
                </ProtectedRoute>
              }
            />

            {/* Product Quiz Routes */}
            <Route
              path="product-quiz"
              element={
                <ProtectedRoute resource={Resource.PRODUCT_QUIZ} action={Action.READ}>
                  <ProductQuizDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="product-quiz/questions"
              element={
                <ProtectedRoute resource={Resource.PRODUCT_QUIZ} action={Action.READ}>
                  <ProductQuizQuestionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="product-quiz/rules"
              element={
                <ProtectedRoute resource={Resource.PRODUCT_QUIZ} action={Action.READ}>
                  <ProductQuizRulesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="product-quiz/analytics"
              element={
                <ProtectedRoute resource={Resource.PRODUCT_QUIZ} action={Action.READ}>
                  <ProductQuizAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="product-quiz/responses"
              element={
                <ProtectedRoute resource={Resource.PRODUCT_QUIZ} action={Action.READ}>
                  <ProductQuizResponsesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="admins"
              element={
                <ProtectedRoute superAdminOnly={true}>
                  <AdminsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="admins/new"
              element={
                <ProtectedRoute superAdminOnly={true}>
                  <AdminFormPage mode="create" />
                </ProtectedRoute>
              }
            />

            <Route
              path="admins/permissions/:adminId"
              element={
                <ProtectedRoute superAdminOnly={true}>
                  <AdminFormPage mode="edit" />
                </ProtectedRoute>
              }
            />

            <Route
              path="activity-log"
              element={
                <ProtectedRoute superAdminOnly={true}>
                  <ActivityLogPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="users"
              element={
                <ProtectedRoute resource={Resource.USERS} action={Action.READ}>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="contact-management"
              element={
                <ProtectedRoute resource={Resource.CONTACT} action={Action.READ}>
                  <ContactManagementPage key="contact" form="contact" />
                </ProtectedRoute>
              }
            />

            <Route
              path="corporate-enquiries"
              element={
                <ProtectedRoute resource={Resource.CONTACT} action={Action.READ}>
                  <ContactManagementPage key="corporate" form="corporate" />
                </ProtectedRoute>
              }
            />

            <Route
              path="decor-enquiries"
              element={
                <ProtectedRoute resource={Resource.CONTACT} action={Action.READ}>
                  <ContactManagementPage key="decor" form="decor" />
                </ProtectedRoute>
              }
            />

            <Route
              path="reviews-management"
              element={
                <ProtectedRoute resource={Resource.REVIEWS} action={Action.READ}>
                  <ReviewsManagementPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="product-sections"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.UPDATE}
                >
                  <ProductSectionsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="subscriptions"
              element={
                <ProtectedRoute resource={Resource.ORDERS} action={Action.READ}>
                  <SubscriptionsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="delivery"
              element={
                <ProtectedRoute
                  resource={Resource.DELIVERY}
                  action={Action.READ}
                >
                  <DeliveryPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="add-ons"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.READ}
                >
                  <AddOnsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="badges"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.READ}
                >
                  <BadgesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="personalisation"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.READ}
                >
                  <PersonalisationPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="popular-searches"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.READ}
                >
                  <PopularSearchesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="checkout-recommendations"
              element={
                <ProtectedRoute
                  resource={Resource.PRODUCTS}
                  action={Action.READ}
                >
                  <CheckoutRecommendationsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="faq-management"
              element={
                <ProtectedRoute resource={Resource.FAQS} action={Action.READ}>
                  <FAQManagementPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="faq-management/create"
              element={
                <ProtectedRoute resource={Resource.FAQS} action={Action.CREATE}>
                  <FAQCreatePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="brands"
              element={
                <ProtectedRoute resource={Resource.BRANDS} action={Action.READ}>
                  <BrandsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="banners/new"
              element={
                <ProtectedRoute
                  resource={Resource.BANNERS}
                  action={Action.CREATE}
                >
                  <BannersPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="banners/:id"
              element={
                <ProtectedRoute
                  resource={Resource.BANNERS}
                  action={Action.UPDATE}
                >
                  <BannersPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="banners"
              element={
                <ProtectedRoute resource={Resource.BANNERS} action={Action.READ}>
                  <BannersPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="video-reels/new"
              element={
                <ProtectedRoute
                  resource={Resource.BANNERS}
                  action={Action.CREATE}
                >
                  <VideoReelsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="video-reels/:id"
              element={
                <ProtectedRoute
                  resource={Resource.BANNERS}
                  action={Action.UPDATE}
                >
                  <VideoReelsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="video-reels"
              element={
                <ProtectedRoute resource={Resource.BANNERS} action={Action.READ}>
                  <VideoReelsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="partner"
              element={
                <ProtectedRoute>
                  <PartnerPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="partners/:id"
              element={
                <ProtectedRoute>
                  <PartnerDetailsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="help"
              element={
                <ProtectedRoute>
                  <AdminHelpPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>

        <Toaster position="top-center" richColors />
      </LanguageProvider>
    </AuthProvider>
  );
};

export default App;
