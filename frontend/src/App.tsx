import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "@/components/theme-provider";
import { I18nProvider } from "@/i18n";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { CountryProvider } from "./hooks/useCountry";
import { SubscriptionProvider } from "./hooks/useSubscription";
import { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getEmbedOrgSlug } from "./lib/embedHost";

// Lazy load all route components for code splitting
const LandingPage = lazy(() => import("./pages/LandingPage"));
const SupplierRequestForm = lazy(() => import("./pages/SupplierRequestForm"));
const SponsorApplicationForm = lazy(
  () => import("./pages/SponsorApplicationForm"),
);
const Events = lazy(() => import("./pages/Events"));
const Pricing = lazy(() => import("./pages/pricing"));
const Blog = lazy(() => import("./pages/Blog"));
const Slides = lazy(() => import("./pages/Slides"));
const FAQ = lazy(() => import("./pages/faqs"));
const ContactUsPage = lazy(() => import("./pages/contactUs"));
const TablePaymentPage = lazy(() => import("./components/user/tablePaymentPage"));
const ScheduledSpacePaymentPage = lazy(() => import("./components/user/scheduledSpacePaymentPage"));
const SpeakerPaymentPage = lazy(() => import("./components/user/speakerPaymentPage"));
const TicketPaymentPage = lazy(() => import("./components/user/ticketPaymentPage"));
const TicketCart = lazy(() => import("./components/user/ticketCart"));
const RoundTablePaymentPage = lazy(() => import("./components/user/roundTablePaymentPage"));
const WorkshopPaymentPage = lazy(() => import("./components/user/workshopPaymentPage"));
const WorkshopCheckoutPage = lazy(() => import("./components/user/workshopCheckoutPage"));
const WorkshopRequestPaymentPage = lazy(() => import("./components/user/workshopRequestPaymentPage"));

// Auth pages
const AdminLogs = lazy(() => import("./components/auth/loginAdmin").then(m => ({ default: m.AdminLogs })));
const OrganizerLogin = lazy(() => import("./components/auth/organizerLogin").then(m => ({ default: m.OrganizerLogin })));
const OrganizerRegister = lazy(() => import("./components/auth/organizerRegister").then(m => ({ default: m.OrganizerRegister })));
const OrganizerEShopLogin = lazy(() => import("./components/auth/organizerAuthlogin").then(m => ({ default: m.OrganizerEShopLogin })));
const AgentLogin = lazy(() => import("./components/auth/AgentLogin").then(m => ({ default: m.AgentLogin })));

// Public pages
const AboutUsPage = lazy(() => import("./pages/aboutUs").then(m => ({ default: m.AboutUsPage })));
const TermsAndConditionsPage = lazy(() => import("./pages/termsAndConditions").then(m => ({ default: m.TermsAndConditionsPage })));
const PrivacyPolicyPage = lazy(() => import("./pages/privacyPolicy").then(m => ({ default: m.PrivacyPolicyPage })));

// User-facing
const OrganizerStorefront = lazy(() => import("./components/user/organizerStoreFront").then(m => ({ default: m.OrganizerStorefront })));
const EventFront = lazy(() => import("./components/user/eventFront").then(m => ({ default: m.EventFront })));
const EventfrontGoogleMemberCallback = lazy(() =>
  import("./components/user/EventfrontGoogleMemberCallback").then((m) => ({
    default: m.EventfrontGoogleMemberCallback,
  })),
);

// Dashboards (heavy components)
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard").then(m => ({ default: m.AdminDashboard })));
const AgentDashboard = lazy(() => import("./pages/agent/AgentDashboard").then(m => ({ default: m.AgentDashboard })));
const OrganizerDashboard = lazy(() => import("./pages/organizer/OrganizerDashboard").then(m => ({ default: m.OrganizerDashboard })));
const UserDashboard = lazy(() => import("./pages/user/UserDashboard").then(m => ({ default: m.UserDashboard })));
const QRTicketScanner = lazy(() => import("./components/organizer/ORCodeScanner"));
const WeddingRoomTicket = lazy(() => import("./pages/WeddingRoomTicket"));
const PublicEventFeedback = lazy(() => import("./pages/PublicEventFeedback"));

// Loading screen while validating token
function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-slate-600">Loading...</p>
      </div>
    </div>
  );
}

// Guard for "user" role
function RequireUserRole({ children }: { children: JSX.Element }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (user.roles?.[0] !== "user") return <Navigate to="/" replace />;
  return children;
}

function CleanStorefrontUrl() {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    const hostname = window.location.hostname;

    const isStorefrontPath = /^\/[^/]+$/.test(path);

    // 2. Define routes that should NEVER be cleaned (Safety Net)
    const protectedRoutes = [
      // Event / Organizer routes
      "/ticket-payment",
      "/ticket-cart",
      "/table-payment",
      "/scheduled-space-payment",
      "/speaker-payment",
      "/round-table-payment",
      "/workshop-payment",
      "/workshop-checkout",
      "/workshop-request-payment",
      "/events",
      "/organizer-dashboard",
      "/organizer",
      "/event-login",

      // Auth routes
      "/login",
      "/register",
      "/admin-login",
      "/admin-dashboard",

      // Public pages
      "/pricing",
      "/blog",
      "/faq",
      "/about",
      "/contact",
      "/terms",
      "/privacy-policy",
    ];

    const isProtected = protectedRoutes.some((route) => path.startsWith(route));

    // 3. Only run cleanup if it IS a storefront path AND NOT a protected route
    if (isStorefrontPath && !isProtected) {
      if (hostname === "xcionasia.com" || hostname === "www.xcionasia.com") {
        // This keeps the store data loaded but hides the slug in the URL bar
        window.history.replaceState(null, "", "/");
      }
    }
  }, [location]);

  return null;
}

function AppContent() {
  const navigate = useNavigate();

  useEffect(() => {
    const domain = window.location.hostname;
    let ogTitle = "EventSH - Online Platform for Events Management"; // default

    // Customize based on domain
    if (domain.includes("eventsh.jicama.tech") || domain.includes("eventsh.com")) {
      ogTitle = "EventSH - Online Platform for Events Management";
    } else if (domain.includes("xcionasia.com")) {
      ogTitle = "XcionAsia - Events Management Company";
    } else if (domain.includes("localhost")) {
      ogTitle = "EventSH Development - Events Management Platform";
    }

    // Update or create og:title meta tag
    let ogTitleTag = document.querySelector(
      'meta[property="og:title"]',
    ) as HTMLMetaElement;
    if (!ogTitleTag) {
      ogTitleTag = document.createElement("meta");
      ogTitleTag.setAttribute("property", "og:title");
      document.head.appendChild(ogTitleTag);
    }
    ogTitleTag.setAttribute("content", ogTitle);

    // Also update document title for consistency
    document.title = ogTitle;

    // Optional: Update og:description dynamically too
    let ogDescTag = document.querySelector(
      'meta[property="og:description"]',
    ) as HTMLMetaElement;
    if (!ogDescTag) {
      ogDescTag = document.createElement("meta");
      ogDescTag.setAttribute("property", "og:description");
      document.head.appendChild(ogDescTag);
    }

    const description = domain.includes("jicama.tech")
      ? "Professional event management platform by Jicama.Tech"
      : "Comprehensive platform for event organizers to manage their business online";

    ogDescTag.setAttribute("content", description);
  }, []);

  useEffect(() => {
    const domain = window.location.hostname;
    const domainToStoreMap = { "xcionasia.com": "xcionasia" };
    const shopName = domainToStoreMap[domain];

    // Only redirect if at /
    if (shopName && window.location.pathname === "/") {
      navigate(`/${shopName}`);
    }
  }, [navigate]);

  const { user, logout, loading } = useAuth();

  // Short-circuit the Google-member popup callback BEFORE any auth /
  // role gating runs. The popup needs to read its query params, post
  // the profile to its opener, and close itself — auth state of the
  // current browser session is irrelevant. Without this, a logged-in
  // organizer (or any user) would route the popup through the role
  // branch's catch-all redirect and the callback component would
  // never mount.
  if (
    typeof window !== "undefined" &&
    window.location.pathname === "/eventsh-google-member-callback"
  ) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <EventfrontGoogleMemberCallback />
      </Suspense>
    );
  }

  // The public feedback link is handed to people with no account, but the
  // organizer testing their own link IS signed in — routed through the role
  // branches below it would hit their catch-all and redirect away.
  // Short-circuited like the OAuth callback above so it renders for everyone.
  if (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/feedback/")
  ) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/feedback/:eventId" element={<PublicEventFeedback />} />
        </Routes>
      </Suspense>
    );
  }

  if (loading) {
    return <LoadingScreen />;
  }

  // Partner-domain embed: when the React app is reverse-proxied under
  // jicama.tech/events/* (and similar), `/events` should render the mapped
  // organizer's storefront instead of the eventsh.com events listing. On
  // eventsh.com itself, embedOrgSlug is null and routing is unchanged.
  const embedOrgSlug = getEmbedOrgSlug();

  return (
    <Suspense fallback={<LoadingScreen />}>
      <CleanStorefrontUrl />

      {/* A token with no roles is not a usable session — render the public
          app rather than the role-switch below, which indexes into roles. */}
      {!user || !user.roles?.length ? (
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/events"
            element={
              embedOrgSlug ? (
                <OrganizerStorefront
                  onBack={() => navigate(-1)}
                  organizationName={embedOrgSlug}
                />
              ) : (
                <Events />
              )
            }
          />
          {embedOrgSlug && (
            <Route
              path="/events/:id"
              element={<EventFront eventId={""} onBack={() => {}} />}
            />
          )}
          {/* Google OAuth popup callback for the eventfront "Become a
              member" flow. The popup lands here, posts the profile to
              its opener, then closes itself. */}
          <Route
            path="/eventsh-google-member-callback"
            element={<EventfrontGoogleMemberCallback />}
          />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/about" element={<AboutUsPage />} />
          <Route path="/organizer/login" element={<OrganizerEShopLogin />} />
          <Route path="/register" element={<OrganizerRegister />} />
          <Route path="/contact" element={<ContactUsPage />} />
          <Route path="/slides" element={<Slides />} />
          <Route path="/terms" element={<TermsAndConditionsPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/admin-login" element={<AdminLogs />} />
          <Route path="/agent-login" element={<AgentLogin />} />
          <Route
            path="/events/:eventId/scan-tickets"
            element={<QRTicketScanner />}
          />
          <Route path="/wedding-room/:token" element={<WeddingRoomTicket />} />
          <Route path="/ticket-payment" element={<TicketPaymentPage />} />
          <Route path="/table-payment" element={<TablePaymentPage />} />
          <Route path="/scheduled-space-payment" element={<ScheduledSpacePaymentPage />} />
          <Route path="/speaker-payment" element={<SpeakerPaymentPage />} />
          <Route path="/round-table-payment" element={<RoundTablePaymentPage />} />
          <Route path="/workshop-payment" element={<WorkshopPaymentPage />} />
          <Route path="/workshop-checkout" element={<WorkshopCheckoutPage />} />
          <Route path="/workshop-request-payment" element={<WorkshopRequestPaymentPage />} />
          <Route
            path="/event-login"
            element={<Navigate to="/organizer/login" replace />}
          />
          <Route
            path="/:organizationName"
            element={<OrganizerStorefront onBack={() => navigate(-1)} />}
          />
          {/* No-param fallback so /ticket-cart (without organizerId) loads
              the cart from localStorage instead of being captured by the
              catch-all /:organizationName storefront route below. */}
          <Route path="/ticket-cart" element={<TicketCart />} />
          <Route path="/ticket-cart/:organizerId" element={<TicketCart />} />
          <Route
            path="/:organizationName/events/:id/supplier"
            element={<SupplierRequestForm />}
          />
          <Route
            path="/events/:id/supplier"
            element={<SupplierRequestForm />}
          />
          <Route
            path="/:organizationName/events/:id/sponsor"
            element={<SponsorApplicationForm />}
          />
          <Route
            path="/events/:id/sponsor"
            element={<SponsorApplicationForm />}
          />
          <Route
            path="/:organizationName/events/:id"
            element={<EventFront eventId={""} onBack={() => {}} />}
          />
          <Route
            path="/login"
            element={<Navigate to="/organizer/login" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        (() => {
          // A session without roles is not a usable session. Indexing straight
          // into roles here threw "Cannot read properties of undefined
          // (reading '0')" and took down the entire app with no way out.
          const primaryRole = user.roles?.[0];
          switch (primaryRole) {
            case "admin":
              return (
                <Routes>
                  <Route
                    path="/"
                    element={<Navigate to="/admin-dashboard" replace />}
                  />
                  <Route
                    path="/admin-dashboard"
                    element={<AdminDashboard onLogout={logout} />}
                  />
                  <Route
                    path="*"
                    element={<Navigate to="/admin-dashboard" replace />}
                  />
                </Routes>
              );
            case "individual":
              // Google-signed-in users who haven't completed organizer
              // registration yet. They get a stripped-down OrganizerDashboard
              // (sidebar hidden, locked to chatbot) and access to /register
              // so the chatbot can route them through registration.
              return (
                <Routes>
                  <Route
                    path="/"
                    element={<Navigate to="/organizer-dashboard" replace />}
                  />
                  <Route
                    path="/organizer-dashboard"
                    element={
                      <OrganizerDashboard
                        onLogout={logout}
                        onViewEvent={() => {}}
                      />
                    }
                  />
                  <Route path="/register" element={<OrganizerRegister />} />
                  {/* Individuals get a storefront the moment they publish
                      their first event (auto-lazy-created by the events
                      controller). Mount the public-facing routes here so
                      the "Open" / "Store" / "Copy link" buttons in the
                      chatbot work for the signed-in author too — without
                      this, any /:slug/events/:id URL falls through to *
                      and bounces back to the dashboard. */}
                  <Route
                    path="/:organizationName/events/:id"
                    element={<EventFront eventId={""} onBack={() => {}} />}
                  />
                  <Route
                    path="/events/:id"
                    element={<EventFront eventId={""} onBack={() => {}} />}
                  />
                  <Route
                    path="/:organizationName"
                    element={<OrganizerStorefront onBack={() => navigate(-1)} />}
                  />
                  <Route path="/ticket-cart" element={<TicketCart />} />
                  <Route
                    path="/ticket-cart/:organizerId"
                    element={<TicketCart />}
                  />
                  <Route path="/ticket-payment" element={<TicketPaymentPage />} />
                  <Route
                    path="*"
                    element={<Navigate to="/organizer-dashboard" replace />}
                  />
                </Routes>
              );
            case "organizer":
              return (
                <Routes>
                  <Route
                    path="/"
                    element={<Navigate to="/organizer-dashboard" replace />}
                  />
                  <Route
                    path="/events/:eventId/scan-tickets"
                    element={<QRTicketScanner />}
                  />
                  <Route
                    path="/:organizationName"
                    element={
                      <OrganizerStorefront onBack={() => navigate(-1)} />
                    }
                  />
                  {/* No-param fallback for /ticket-cart */}
                  <Route path="/ticket-cart" element={<TicketCart />} />
                  <Route
                    path="/ticket-cart/:organizerId"
                    element={<TicketCart />}
                  />
                  <Route
                    path="/:organizationName/events/:id"
                    element={<EventFront eventId={""} onBack={() => {}} />}
                  />
                  <Route
                    path="/ticket-payment"
                    element={<TicketPaymentPage />}
                  />
                  <Route path="/table-payment" element={<TablePaymentPage />} />
          <Route path="/scheduled-space-payment" element={<ScheduledSpacePaymentPage />} />
          <Route path="/speaker-payment" element={<SpeakerPaymentPage />} />
          <Route path="/round-table-payment" element={<RoundTablePaymentPage />} />
          <Route path="/workshop-payment" element={<WorkshopPaymentPage />} />
          <Route path="/workshop-checkout" element={<WorkshopCheckoutPage />} />
          <Route path="/workshop-request-payment" element={<WorkshopRequestPaymentPage />} />
                  <Route
                    path="/organizer-dashboard"
                    element={
                      <OrganizerDashboard
                        onLogout={logout}
                        onViewEvent={() => {}}
                      />
                    }
                  />
                  <Route
                    path="*"
                    element={<Navigate to="/organizer-dashboard" replace />}
                  />
                </Routes>
              );
            case "agent":
              return (
                <Routes>
                  <Route
                    path="/"
                    element={<Navigate to="/agent-dashboard" replace />}
                  />
                  <Route
                    path="/agent-dashboard"
                    element={<AgentDashboard onLogout={logout} />}
                  />
                  <Route
                    path="*"
                    element={<Navigate to="/agent-dashboard" replace />}
                  />
                </Routes>
              );
            case "user":
              return (
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  {embedOrgSlug && (
                    <Route
                      path="/events"
                      element={
                        <OrganizerStorefront
                          onBack={() => navigate(-1)}
                          organizationName={embedOrgSlug}
                        />
                      }
                    />
                  )}
                  {embedOrgSlug && (
                    <Route
                      path="/events/:id"
                      element={<EventFront eventId={""} onBack={() => {}} />}
                    />
                  )}
                  <Route
                    path="/organizer/login"
                    element={<OrganizerEShopLogin />}
                  />
                  <Route path="/user-dashboard" element={<UserDashboard />} />
                  <Route
                    path="/:organizationName/events/:id"
                    element={<EventFront eventId={""} onBack={() => {}} />}
                  />
                  <Route
                    path="/:organizationName"
                    element={
                      <OrganizerStorefront onBack={() => navigate(-1)} />
                    }
                  />
                  {/* No-param fallback for /ticket-cart */}
                  <Route path="/ticket-cart" element={<TicketCart />} />
                  <Route
                    path="/ticket-cart/:organizerId"
                    element={<TicketCart />}
                  />
                  <Route
                    path="/ticket-payment"
                    element={<TicketPaymentPage />}
                  />
                  <Route path="/table-payment" element={<TablePaymentPage />} />
          <Route path="/scheduled-space-payment" element={<ScheduledSpacePaymentPage />} />
          <Route path="/speaker-payment" element={<SpeakerPaymentPage />} />
          <Route path="/round-table-payment" element={<RoundTablePaymentPage />} />
          <Route path="/workshop-payment" element={<WorkshopPaymentPage />} />
          <Route path="/workshop-checkout" element={<WorkshopCheckoutPage />} />
          <Route path="/workshop-request-payment" element={<WorkshopRequestPaymentPage />} />

                  <Route
                    path="/login"
                    element={<Navigate to="/organizer/login" replace />}
                  />
                  <Route
                    path="/register"
                    element={
                      <RequireUserRole>
                        <OrganizerRegister />
                      </RequireUserRole>
                    }
                  />
                  <Route
                    path="*"
                    element={<Navigate to="/user-dashboard" replace />}
                  />
                </Routes>
              );
            default:
              return (
                <Routes>
                  <Route
                    path="*"
                    element={
                      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-pink-50">
                        <div className="text-center bg-white p-8 rounded-2xl shadow-xl max-w-md">
                          <h1 className="text-2xl font-bold mb-4 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                            Welcome, {primaryRole}!
                          </h1>
                          <p className="text-gray-600 mb-6">
                            Your dashboard is coming soon...
                          </p>
                          <button
                            onClick={logout}
                            className="px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-lg font-medium transition-all duration-300 shadow-lg hover:shadow-xl"
                          >
                            Logout
                          </button>
                        </div>
                      </div>
                    }
                  />
                </Routes>
              );
          }
        })()
      )}
    </Suspense>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 min before refetch
      gcTime: 10 * 60 * 1000,   // 10 min cache retention
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

const App = () => (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
    <HelmetProvider>
      {/* The router sits above ThemeProvider so the theme can follow the
          route: the organizer's light/dark choice only applies on the
          dashboard, every public page stays light (see theme-provider.tsx). */}
      <BrowserRouter>
        {/* Light/dark for the dashboard. `enableSystem` is off on purpose: most
            of the app still paints with literal light colours (bg-white,
            bg-slate-50 and friends) rather than theme tokens, so following the
            OS would drop a visitor whose machine is dark into a half-converted
            screen they never asked for. Dark stays opt-in via ThemeToggle until
            that repaint is finished, then this can become `enableSystem`. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <I18nProvider>
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <AuthProvider>
                  <CountryProvider>
                    <SubscriptionProvider>
                      <AppContent />
                    </SubscriptionProvider>
                  </CountryProvider>
                </AuthProvider>
              </TooltipProvider>
            </QueryClientProvider>
          </I18nProvider>
        </ThemeProvider>
      </BrowserRouter>
    </HelmetProvider>
  </GoogleOAuthProvider>
);

export default App;
