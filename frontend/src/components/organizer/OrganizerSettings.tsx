import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { SubscriptionCheckoutDialog } from "./SubscriptionCheckoutDialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PhoneField from "@/components/ui/PhoneField";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import {
  Store,
  Palette,
  ShoppingCart,
  CreditCard,
  Package,
  Bell,
  Globe,
  Settings,
  Upload,
  Truck,
  DollarSign,
  Mail,
  Phone,
  MapPin,
  Clock,
  Lock,
  Shield,
  ExternalLink,
  BellRing,
  CalendarIcon,
  FileText,
  Building,
  QrCode,
  Flag,
  Banknote,
  AlertCircle,
  Eye,
  EyeOff,
  ReceiptText,
  Building2,
  CheckCircle2,
  Zap,
  Info,
  ShieldCheck,
  Loader,
  Receipt,
  ReceiptTextIcon,
  CopyPlusIcon,
  Trash,
  Edit3,
  UserPlus2,
  Plus,
  Award,
  Copy,
  RefreshCw,
  Plug,
} from "lucide-react";
import { MembershipPanel } from "./MembershipPanel";
import { ComboxConnector } from "./ComboxConnector";
import { WhatsAppSettings } from "./whatsapp/WhatsAppSettings";
import { jwtDecode } from "jwt-decode";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { format } from "date-fns";
import { Calendar } from "../ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { buildPayNowQrUrl, describePayNowPayee } from "@/lib/paynowQr";
import { lazy, Suspense } from "react";
import "react-quill/dist/quill.snow.css";
const ReactQuill = lazy(() => import("react-quill"));
import { useCurrency } from "@/hooks/useCurrencyhook";
import { useCountry } from "@/hooks/useCountry";
// import { Globe, CreditCard } from "lucide-react";

export const modules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["clean"],
  ],
};

interface Operator {
  _id?: string;
  name: string;
  email: string;
  // Optional company/private email — progress emails go here too.
  companyEmail?: string;
  // Optional — an operator saved with only a name + Gmail has no number at
  // all (the backend omits the field rather than storing "").
  whatsAppNumber?: string;
  organizerId?: string;
  accessTabs?: string[];
  // When false, this operator does not receive notification emails.
  allowEmails?: boolean;
  canApproveExpenses?: boolean;
  // Auto-generated, unique per operator — appended as ?ref= to every event
  // link this operator copies / shares from the dashboard, so bookings made
  // through it are credited to them in Participants.
  referralCode?: string;
  // Opt-in gate: the code above is only shown here (and only added to links
  // / credited on bookings) while this is true.
  referralEnabled?: boolean;
}

interface ShopkeeperSettingsProps {
  onSave?: (settings: any) => void;
}

import { useCountryCodes } from "@/hooks/useCountryCodes";
import { t } from "@/i18n/t";

interface Country {
  name: string;
  code: string;
  dialCode: string;
}

// Overlay wrapper to blur and disable non-profile tabs
export function BlurWrapper({
  children,
  label = "In development",
}: {
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <span className="rounded-full bg-black/60 text-white text-xs md:text-sm px-3 py-1 shadow">
          {label}
        </span>
      </div>
      <div className="blur-sm pointer-events-none select-none">{children}</div>
    </div>
  );
}

export function OrganizerSettings({ onSave }: ShopkeeperSettingsProps) {
  const { toast } = useToast();
  // Customize Email is a subscription-plan feature — the Personal Email
  // (custom sender) card only renders when the active plan includes it.
  const { isModuleEnabled, isModuleSectionEnabled } = useSubscription();
  const customEmailInPlan = isModuleEnabled("customEmail");
  // WhatsApp Connection (the organizer's own linked number) is a paid add-on;
  // without it the card shows the upgrade prompt plus a way to unlink a phone
  // that is still linked from before (see WhatsAppSettings).
  const whatsappConnectInPlan = isModuleEnabled("whatsappConnect");
  const [paymentQrFile, setPaymentQrFile] = useState<File | null>(null);
  const [paymentQrPreview, setPaymentQrPreview] = useState<string | null>(null);
  const apiURL = __API_URL__;

  // --- Personal / custom sending email ---
  const [emailCfg, setEmailCfg] = useState({
    enabled: false,
    fromName: "",
    fromEmail: "",
    smtpHost: "",
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: "",
    smtpPass: "",
  });
  const [emailCfgHasPassword, setEmailCfgHasPassword] = useState(false);
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [emailCfgSaving, setEmailCfgSaving] = useState(false);
  const [emailCfgTesting, setEmailCfgTesting] = useState(false);
  const [emailTestTo, setEmailTestTo] = useState("");

  // The organizer id lives in the JWT (sub), with fallbacks for operator
  // tokens that carry it under organizerId/userId.
  const getOrgId = (): string | null => {
    try {
      const token = sessionStorage.getItem("token");
      if (!token) return null;
      const decoded: any = jwtDecode(token);
      return decoded?.sub || decoded?.organizerId || decoded?.userId || null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const id = getOrgId();
    if (!id) return;
    const token = sessionStorage.getItem("token");
    fetch(`${apiURL}/organizers/${id}/email-config`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.json())
      .then((j) => {
        const d = j?.data || {};
        setEmailCfg((prev) => ({
          ...prev,
          enabled: !!d.enabled,
          fromName: d.fromName || "",
          fromEmail: d.fromEmail || "",
          smtpHost: d.smtpHost || "",
          smtpPort: d.smtpPort || 465,
          smtpSecure: d.smtpSecure ?? true,
          smtpUser: d.smtpUser || "",
          // Load the saved (decrypted) password so the organizer can reveal it.
          smtpPass: d.smtpPass || "",
        }));
        setEmailCfgHasPassword(!!d.hasPassword);
        if (!emailTestTo && d.fromEmail) setEmailTestTo(d.fromEmail);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveEmailConfig = async () => {
    const id = getOrgId();
    if (!id) return;
    setEmailCfgSaving(true);
    try {
      // The route is guarded (OrganizerOrApiKeyGuard) — without the token
      // this save always answered 401.
      const token = sessionStorage.getItem("token");
      const res = await fetch(`${apiURL}/organizers/${id}/email-config`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(emailCfg),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.message || "Could not save");
      setEmailCfgHasPassword(!!j?.data?.hasPassword);
      // Keep the password in the field so the organizer can still view it via
      // the eye toggle after saving (it stays encrypted at rest in the DB).
      toast({ title: "Saved", description: "Email settings updated." });
    } catch (e: any) {
      toast({
        title: "Couldn't save",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setEmailCfgSaving(false);
    }
  };

  const sendTestEmail = async () => {
    const id = getOrgId();
    if (!id) return;
    const to = emailTestTo || emailCfg.fromEmail;
    if (!to) {
      toast({ title: "Enter a test recipient", variant: "destructive" });
      return;
    }
    setEmailCfgTesting(true);
    try {
      const token = sessionStorage.getItem("token");
      const res = await fetch(`${apiURL}/organizers/${id}/email-config/test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...emailCfg, to }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.message || "Test failed");
      toast({ title: "Test sent", description: j?.message || `Sent to ${to}` });
    } catch (e: any) {
      toast({
        title: "Test failed",
        description: e?.message || "Check your SMTP details.",
        variant: "destructive",
      });
    } finally {
      setEmailCfgTesting(false);
    }
  };

  // --- Subscription tab state ---
  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSubscription, setLoadingSubscription] = useState(true);
  const [changePlanOpen, setChangePlanOpen] = useState(false);
  // Paid-plan checkout state: holds the plan the organizer wants to subscribe
  // to. When set (and price > 0), the SubscriptionCheckoutDialog opens.
  const [checkoutPlan, setCheckoutPlan] = useState<{
    _id: string;
    planName: string;
  } | null>(null);
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [switchingPlanId, setSwitchingPlanId] = useState<string | null>(null);

  // --- Business categories (shared across all organizers) ---
  const [categories, setCategories] = useState<{ _id: string; name: string }[]>(
    [],
  );
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const loadCategories = async () => {
    try {
      const res = await fetch(`${apiURL}/categories`);
      if (res.ok) {
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to load categories:", err);
    }
  };

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    setSavingCategory(true);
    try {
      const token = sessionStorage.getItem("token");
      const res = await fetch(`${apiURL}/categories`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to add category");
      }
      const created = await res.json();
      await loadCategories();
      setOrganizerProfile((p) => ({ ...p, businessCategory: created.name }));
      setNewCategoryName("");
      setShowAddCategory(false);
      toast({
        duration: 4000,
        title: "Category added",
        description: `"${created.name}" is now available to all organizers.`,
      });
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Failed to add category",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSavingCategory(false);
    }
  };

  const loadSubscription = async () => {
    try {
      setLoadingSubscription(true);
      const token = sessionStorage.getItem("token");
      if (!token) return;
      const decoded: any = jwtDecode(token);
      const id = decoded.sub;
      const res = await fetch(`${apiURL}/organizers/subscription/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setSubscription(await res.json());
    } catch (err) {
      console.error("Failed to load subscription:", err);
    } finally {
      setLoadingSubscription(false);
    }
  };

  const openChangePlan = async () => {
    setChangePlanOpen(true);
    setLoadingPlans(true);
    try {
      // Route through the per-organizer endpoint so plans that admins
      // restricted via `visibleToOrganizers` only surface to the right
      // organizers. Falls back to the global active-plans list when
      // the JWT can't be decoded (shouldn't happen — settings page is
      // auth-gated — but defensive).
      let url = `${apiURL}/plans/get-plans?active=true`;
      try {
        const token = sessionStorage.getItem("token");
        if (token) {
          const decoded: any = jwtDecode(token);
          const id = decoded?.sub || decoded?.userId;
          if (id) url = `${apiURL}/plans/for-organizer/${id}`;
        }
      } catch {
        // ignore — keep the fallback URL
      }
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setAvailablePlans(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to load plans:", err);
    } finally {
      setLoadingPlans(false);
    }
  };

  /**
   * Pick the relevant price for the organizer's region. Mirrors the price
   * the plan-picker shows. Returns 0 if not set — that's the signal to skip
   * checkout and switch directly.
   */
  const effectivePrice = (plan: any): number => {
    const inINR =
      selectedCountry === "IN" || selectedCountry === "India";
    return Number(
      (inINR && plan?.priceINR) || plan?.price || 0,
    );
  };

  const switchToPlan = async (plan: any) => {
    // Paid plan → route through the new checkout dialog so admin can
    // verify payment before the plan activates.
    if (effectivePrice(plan) > 0) {
      setCheckoutPlan({ _id: plan._id, planName: plan.planName });
      return;
    }
    // Free plan — keep the existing direct-switch behavior.
    try {
      setSwitchingPlanId(plan._id);
      const token = sessionStorage.getItem("token");
      if (!token) return;
      const decoded: any = jwtDecode(token);
      const id = decoded.sub;
      const res = await fetch(
        `${apiURL}/organizers/add-subscription-plan-for-organizer/${id}/plan/${plan._id}`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) throw new Error("Failed to switch plan");
      setChangePlanOpen(false);
      await loadSubscription();
      toast({
        duration: 5000,
        title: "Plan switched successfully",
        description: "Your subscription has been updated.",
      });
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Failed to switch plan",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSwitchingPlanId(null);
    }
  };

  useEffect(() => {
    loadSubscription();
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Country codes for WhatsApp — single shared hook (local data, no network).
  const { countries, loading: loadingCountries } = useCountryCodes();
  const [countryCode, setCountryCode] = useState("+91");
  const [whatsAppNumber, setwhatsAppNumber] = useState("");
  const [whatsappVerified, setWhatsappVerified] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const APPYFLOW_KEY = import.meta.env.VITE_APPYFLOW_KEY_SECRET;

  const { country: globalCountry, setCountry: setGlobalCountry } = useCountry();
  const [selectedCountry, setSelectedCountry] = useState(globalCountry || "IN");
  const { formatPrice, getSymbol } = useCurrency(selectedCountry);
  const [isSaving, setIsSaving] = useState(false);
  const [profile, setProfile] = useState({
    organizationName: "",
    ownerName: "",
    email: "",
    phone: "",
    address: "",
    description: "",
    GSTNumber: "",
    UENNumber: "",
  });

  const currentCountry = countries.find((c) => c.code === selectedCountry);

  const [gstVerified, setGstVerified] = useState(false);
  const [gstVerifying, setGstVerifying] = useState(false);
  const [gstError, setGstError] = useState("");
  const [uenVerified, setUenVerified] = useState(false);
  const [uenVerifying, setUenVerifying] = useState(false);
  const [uenError, setUenError] = useState("");
  // Live $1 PayNow QR so the organizer can scan and confirm the UEN routes
  // money to their own account.
  const [payNowVerifyOpen, setPayNowVerifyOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [gstDetails, setGstDetails] = useState(null);
  const [gstValid, setGstValid] = useState<boolean | null>(null);
  const [ueValid, setUeValid] = useState<boolean | null>(null);

  // Profile (aligned to Shopkeeper Registration fields)
  const [shopProfile, setOrganizerProfile] = useState({
    _id: "",
    ownerName: "",
    organizationName: "",
    email: "",
    businessEmail: "",
    whatsAppNumber: "",
    phone: "",
    // Multiple contact numbers — surfaced on the eventfront's contact
    // card. `phone` (singular) stays the primary for legacy reads
    // (receipts, login flows); these are extras the organizer
    // publishes for buyers/exhibitors to reach them.
    contactPhones: [] as string[],
    // Optional label for each contact number (aligned by index), e.g.
    // "Reception", "EventSH". Shown next to the number on the eventfront.
    contactPhoneNames: [] as string[],
    address: "",
    description: "",
    businessCategory: "",
    country: selectedCountry,
    receiptType: "58MM",
    whatsAppQR: false,
    instagramQR: false,
    dynamicQR: false,
    whatsAppQRNumber: "",
    instagramHandle: "",
    GSTNumber: "",
    UENNumber: "",
    hasDocVerification: false,
    paymentURL: "",
    taxPercentage: 0,
    discountPercentage: 0,
    shopClosedFromDate: "",
    shopClosedToDate: "",
    termsAndConditions: "",
    bankTransferEnabled: false,
    bankName: "",
    bankAccountNumber: "",
    bankIfscCode: "",
    bankSwiftCode: "",
    bankBranchCode: "",
    bankBranch: "",
    accountHolderName: "",
    bankAccountType: "",
    payNowId: "",
    businessHours: {
      monday: { open: "09:00", close: "18:00", closed: false },
      tuesday: { open: "09:00", close: "18:00", closed: false },
      wednesday: { open: "09:00", close: "18:00", closed: false },
      thursday: { open: "09:00", close: "18:00", closed: false },
      friday: { open: "09:00", close: "20:00", closed: false },
      saturday: { open: "10:00", close: "20:00", closed: false },
      sunday: { open: "12:00", close: "17:00", closed: false },
    },
  });

  const [hasDocVerification, setHasDocVerified] = useState(false);

  const [shopClosedFromDate, setOrganizerClosedFromDate] = useState<
    Date | undefined
  >(
    shopProfile.shopClosedFromDate
      ? new Date(shopProfile.shopClosedFromDate)
      : undefined,
  );
  const [shopClosedToDate, setOrganizerClosedToDate] = useState<
    Date | undefined
  >(
    shopProfile.shopClosedToDate
      ? new Date(shopProfile.shopClosedToDate)
      : undefined,
  );

  const [bankInfo, setBankInfo] = useState({
    //
    panNumber: "",
    gstNumber: "",

    // Singapore
    uenNumber: "",

    // Both
    accountHolder: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    accountType: "savings",
    isVerified: false,
  });

  const [showPan, setShowPan] = useState(false);
  const [showUen, setShowUen] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);

  // const handleSaveBankInfo = async () => {
  //   setIsSavingBank(true);
  //   try {
  //     // Encrypt before sending
  //     const encrypted = await encryptSensitiveData(bankInfo);

  //     await api.post(`/shopkeepers/${organizerId}/bank-info`, encrypted);

  //     setBankInfo((prev) => ({ ...prev, isVerified: true }));
  //     toast({ duration: 5000, title: "Bank details saved securely!" });
  //   } finally {
  //     setIsSavingBank(false);
  //   }
  // };

  const handleFromDateChange = (date: Date | undefined) => {
    setOrganizerClosedFromDate(date);

    setOrganizerProfile((p) => {
      // if no date, clear both in profile
      if (!date) {
        return {
          ...p,
          shopClosedFromDate: "",
          shopClosedToDate: "",
        };
      }

      // if current to-date is <= new from-date, clear to-date
      let newToDateStr = p.shopClosedToDate;
      if (shopClosedToDate && shopClosedToDate <= date) {
        setOrganizerClosedToDate(undefined);
        newToDateStr = "";
      }

      return {
        ...p,
        shopClosedFromDate: date.toISOString(), // store as string
        shopClosedToDate: newToDateStr,
      };
    });
  };

  const handleToDateChange = (date: Date | undefined) => {
    setOrganizerClosedToDate(date);

    setOrganizerProfile((p) => ({
      ...p,
      shopClosedToDate: date ? date.toISOString() : "",
    }));
  };

  // Calculate minimum date for "To Date" (From Date + 1 day)
  const getMinToDate = () => {
    if (!shopClosedFromDate) return new Date();

    const d = new Date(shopClosedFromDate);
    d.setDate(d.getDate() + 1);
    return d;
  };

  const handleVerifyGST = async (GSTnumber: string) => {
    try {
      setLoading(true);

      const gstin = GSTnumber?.trim().toUpperCase();
      if (!gstin) {
        toast({
          duration: 5000,
          title: "Error",
          description: "GST Number is required",
        });
        return;
      }

      if (!APPYFLOW_KEY) {
        toast({
          duration: 5000,
          title: "Config error",
          description: "AppyFlow API key not configured",
        });
        return;
      }

      const url = `https://appyflow.in/api/verifyGST?gstNo=${encodeURIComponent(
        gstin,
      )}&key_secret=${encodeURIComponent(APPYFLOW_KEY)}`;

      const response = await fetch(url);
      if (!response.ok) {
        toast({
          duration: 5000,
          title: "Verification failed",
          description: `API error: ${response.status}`,
        });
        setGstValid(false);
        return;
      }

      const data = await response.json();

      if (data?.taxpayerInfo?.sts === "Active" || data?.is_gst_valid === true) {
        setGstValid(true);
        setGstDetails(data);

        toast({
          duration: 5000,
          title: "GST Verified",
          description: `Registered name: ${
            data.taxablePersonName || data.taxpayerInfo?.tradeNam || gstin
          }`,
        });

        // Auto-fill address from GST data
        const addr = data?.taxpayerInfo?.pradr?.addr || data?.pradr?.addr;
        const fullAddress = [
          addr?.bnm,
          addr?.flno,
          addr?.st,
          addr?.loc,
          addr?.dst,
          addr?.stcd,
          addr?.pncd,
        ]
          .filter(Boolean)
          .join(", ");

        setOrganizerProfile((prev) => ({
          ...prev,
          address: fullAddress || prev.address,
          ownerName: data?.taxpayerInfo?.lgnm || prev.ownerName,
          organizationName:
            data?.taxpayerInfo?.tradeNam || prev.organizationName,
          isGSTVerified: true,
          hasDocVerification: true,
        }));
      } else {
        setGstValid(false);
        toast({
          duration: 5000,
          title: "Invalid GST",
          description: "GST number is not valid or inactive",
        });
      }
    } catch (error) {
      console.error("GST verify error", error);
      toast({
        duration: 5000,
        title: "Error",
        description: "Something went wrong while verifying GST",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyUEN = async () => {
    try {
      setUenVerifying(true);
      setUenError("");

      const response = await fetch(`${apiURL}/verify/uen`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          uenNumber: shopProfile.UENNumber,
        }),
      });

      if (!response.ok) {
        throw new Error("Invalid or inactive UEN number");
      }

      setUenVerified(true);
      toast({
        duration: 5000,
        title: "✓ UEN Verified",
        description: "Your UEN number has been verified successfully",
      });
    } catch (error: any) {
      setUenError(error.message || "Failed to verify UEN");
      toast({
        duration: 5000,
        title: "Verification Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUenVerifying(false);
    }
  };

  // Parse existing whatsapp number into country code and local number
  useEffect(() => {
    if (shopProfile.whatsAppNumber) {
      // Try to match country code from existing number
      for (const country of countries) {
        if (shopProfile.whatsAppNumber.startsWith(country.dialCode)) {
          setCountryCode(country.dialCode);
          setwhatsAppNumber(
            shopProfile.whatsAppNumber.slice(country.dialCode.length),
          );
          setWhatsappVerified(true); // Assume existing number is verified
          return;
        }
      }
      // Fallback: assume it's a full number with default country code
      setwhatsAppNumber(shopProfile.whatsAppNumber);
      setWhatsappVerified(true);
    }
  }, [shopProfile.whatsAppNumber, countries]);

  // Get full whatsapp number
  const getFullwhatsAppNumber = () => {
    return countryCode + whatsAppNumber;
  };

  // Send OTP
  const handleSendOtp = async () => {
    if (!whatsAppNumber) {
      toast({
        duration: 5000,
        title: "Please enter WhatsApp number",
        variant: "destructive",
      });
      return;
    }

    setSendingOtp(true);
    try {
      const token = sessionStorage.getItem("token");
      if (!token) {
        toast({
          duration: 5000,
          title: "Please login first",
          variant: "destructive",
        });
        return;
      }

      const decoded = jwtDecode<{ sub: string }>(token);
      const userId = decoded.sub;

      const res = await fetch(`${apiURL}/otp/send-whatsapp-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          whatsAppNumber: getFullwhatsAppNumber(),
        }),
      });

      if (!res.ok) throw new Error("Failed to send WhatsApp OTP");

      const data = await res.json();
      if (data.success) {
        setOtpSent(true);
        toast({
          duration: 5000,
          title: "OTP Sent",
          description: "Please check WhatsApp for OTP",
        });
      } else if (data.alreadyVerified) {
        setWhatsappVerified(true);
        toast({
          duration: 5000,
          title: "Already Verified",
          description: data.message,
        });
      } else {
        throw new Error(data.message);
      }
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSendingOtp(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    if (!otp) {
      toast({
        duration: 5000,
        title: "Please enter OTP",
        variant: "destructive",
      });
      return;
    }

    setVerifyingOtp(true);
    try {
      const token = sessionStorage.getItem("token");
      if (!token) {
        toast({
          duration: 5000,
          title: "Please login first",
          variant: "destructive",
        });
        return;
      }

      const decoded = jwtDecode<{ sub: string }>(token);
      const userId = decoded.sub;

      const res = await fetch(`${apiURL}/users/verify-whatsapp-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId,
          whatsAppNumber: getFullwhatsAppNumber(),
          otp,
        }),
      });

      if (!res.ok) throw new Error("Failed to verify WhatsApp OTP");

      const data = await res.json();
      if (data.success) {
        setWhatsappVerified(true);
        setOtpSent(false);
        setOtp("");
        // Update profile with verified number
        setOrganizerProfile((prev) => ({
          ...prev,
          whatsAppNumber: getFullwhatsAppNumber(),
        }));
        toast({
          duration: 5000,
          title: "WhatsApp Verified",
          description: "Number verified successfully",
        });
      } else if (data.alreadyVerified) {
        setWhatsappVerified(true);
        toast({
          duration: 5000,
          title: "Already Verified",
          description: data.message,
        });
      } else {
        throw new Error(data.message);
      }
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const onPaymentQrChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({
        duration: 5000,
        title: "Invalid file",
        description: "Only images are allowed",
        variant: "destructive",
      });
      return;
    }
    setPaymentQrFile(file);
    setPaymentQrPreview(URL.createObjectURL(file));
  };

  const removePaymentQr = () => {
    if (paymentQrPreview) URL.revokeObjectURL(paymentQrPreview);
    setPaymentQrPreview(null);
    setPaymentQrFile(null);
  };

  // Branding Settings
  const [branding, setBranding] = useState({
    primaryColor: "#3b82f6",
    secondaryColor: "#64748b",
    accentColor: "#f59e0b",
    backgroundColor: "#ffffff",
    textColor: "#1f2937",
    fontFamily: "Inter",
    showLogo: true,
    customCSS: "",
  });

  // Product Settings
  const [productSettings, setProductSettings] = useState({
    defaultCurrency: "USD",
    taxRate: 8.5,
    lowStockThreshold: 10,
    autoPublish: true,
    requireApproval: false,
    allowBackorders: false,
    trackInventory: true,
    showOutOfStock: true,
    enableReviews: true,
    enableWishlist: true,
    productImageSize: "medium",
    enableVariants: true,
    sku: { autoGenerate: true, prefix: "EP", startNumber: 1000 },
  });

  // Cart & Checkout Settings
  const [cartSettings, setCartSettings] = useState({
    enableGuestCheckout: true,
    requireAccountForPurchase: false,
    cartSessionTimeout: 30,
    enableAbandonedCartRecovery: true,
    abandonedCartDelay: 60,
    maxCartItems: 50,
    enableCoupons: true,
    enableDiscounts: true,
    minimumOrderAmount: 0,
    freeShippingThreshold: 50,
    enableMultiplePaymentMethods: true,
    enableSaveForLater: true,
    enableQuickBuy: true,
    showRecommendations: true,
  });

  // Payment Settings
  const [paymentSettings, setPaymentSettings] = useState({
    acceptCreditCards: true,
    acceptDebitCards: true,
    acceptPayPal: true,
    acceptApplePay: false,
    acceptGooglePay: false,
    acceptCrypto: false,
    enableInstallments: false,
    paymentProcessingFee: 2.9,
    refundPolicy: "30 days",
    autoRefund: false,
  });

  const [paymentMethods, setPaymentMethods] = useState({
    razorpayCards: false,
    staticQR: true,
    dynamicQR: false,
    // ...other methods
  });

  const [razorpaySettings, setRazorpaySettings] = useState({
    isConnected: false,
    razorpayAccountId: "",
    businessName: "",
    businessType: "proprietorship",
    accountHolderName: "",
    bankAccountNumber: "",
    bankName: "",
    ifscCode: "",
    panNumber: "",
    gstNumber: "",
    uenNumber: "",
    businessEmail: "",
    businessPhone: "",
    consent: false,
    enableCards: true,
    enableUpi: true,
    enableNetbanking: true,
    enableWallets: false,
  });

  const [isConnectingRazorpay, setIsConnectingRazorpay] = useState(false);
  // Plan sub-toggles for the operators module. `scanner` is not read here:
  // an operator's scanner rights are the per-operator `accessTabs` on their
  // own record, which the organizer sets in the dialog below.
  const canOperatorList = isModuleSectionEnabled("operators", "list");
  const canOperatorCreate = isModuleSectionEnabled("operators", "create");

  const [operators, setOperators] = useState<Operator[]>([]);
  const [operatorDialogOpen, setOperatorDialogOpen] = useState(false);
  const [editingOperatorIndex, setEditingOperatorIndex] = useState<
    number | null
  >(null);
  const [operatorForm, setOperatorForm] = useState<{
    name: string;
    operatorCountryCode: string;
    // Only the Google ID name (the part before "@gmail.com"); the suffix is
    // appended on submit so operators always end up as name@gmail.com.
    operatorEmail: string;
    // Optional company / private email — receives progress emails too.
    operatorCompanyEmail: string;
    operatorLocalNumber: string;
    accessTabs: string[];
    // When off, this operator does not receive notification emails.
    allowEmails: boolean;
    canApproveExpenses: boolean;
    // When off, this operator's referral code stays hidden in the operator
    // list, isn't added to their event links and doesn't credit bookings.
    referralEnabled: boolean;
  }>({
    name: "",
    operatorCountryCode: "+91",
    operatorEmail: "",
    operatorCompanyEmail: "",
    operatorLocalNumber: "",
    accessTabs: [],
    allowEmails: false,
    canApproveExpenses: false,
    referralEnabled: false,
  });
  const [isSavingOperators, setIsSavingOperators] = useState(false);
  // Which operator's referral code is currently being regenerated, so only
  // that card's button shows a spinner rather than the whole list.
  const [regeneratingOperatorId, setRegeneratingOperatorId] = useState<
    string | null
  >(null);

  // const handleConnectRazorpay = async () => {
  //   setIsConnectingRazorpay(true);
  //   try {
  //     // POST razorpaySettings + shopProfile.id to your backend
  //     // Backend will call Razorpay partner API to create account
  //     await api.post(`/payments/razorpay/setup`, {
  //       organizerId: shopProfile.id,
  //       data: razorpaySettings,
  //     });
  //     // Then mark as connected or pending based on response
  //     setRazorpaySettings((prev) => ({
  //       ...prev,
  //       isConnected: true,
  //       razorpayAccountId: "RZP_FAKE_ID", // replace with real id from API
  //     }));
  //   } finally {
  //     setIsConnectingRazorpay(false);
  //   }
  // };

  // Shipping Settings
  const [shippingSettings, setShippingSettings] = useState({
    enableShipping: true,
    freeShippingThreshold: 50,
    defaultShippingCost: 5.99,
    expeditedShipping: true,
    expeditedCost: 12.99,
    internationalShipping: false,
    estimatedDelivery: "3-5 business days",
    trackingEnabled: true,
    packageWeight: 1,
    packageDimensions: { length: 12, width: 8, height: 4 },
  });

  // Coupons UI moved to MyEvents → Events/Coupons tab → CouponsManager.tsx.

  // ✅ Fetch operators from dedicated endpoint
  const fetchOperators = async (organizerId: string, token: string) => {
    try {
      const res = await fetch(
        `${apiURL}/operators/get-by-organizer/${organizerId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) return; // empty list is fine
      const json = await res.json();
      setOperators(json?.data ?? []);
    } catch (err) {
      console.error("Failed to fetch operators", err);
    }
  };

  // ✅ Create operator via POST
  const handleSubmitOperator = async () => {
    // WhatsApp is optional now — operators sign in with Google, so email is
    // the required identity instead.
    if (!operatorForm.name.trim() || !operatorForm.operatorEmail.trim()) {
      toast({
        duration: 3000,
        title: "Name and email are required",
        variant: "destructive",
      });
      return;
    }

    setIsSavingOperators(true);
    try {
      const token = sessionStorage.getItem("token");
      if (!token) throw new Error("Please login");
      const decoded = jwtDecode<{ sub: string }>(token);
      const organizerId = decoded.sub;

      // Only build a number when one was actually entered; otherwise send
      // empty so we don't persist a bare country code like "+91".
      const fullWhatsApp = operatorForm.operatorLocalNumber.trim()
        ? operatorForm.operatorCountryCode + operatorForm.operatorLocalNumber
        : "";

      // Operators sign in with Google — the form only takes the ID name and we
      // always append "@gmail.com" so it's stored as name@gmail.com.
      const fullEmail = `${operatorForm.operatorEmail.trim().toLowerCase()}@gmail.com`;
      // Company email is optional and free-form (any domain).
      const companyEmail = operatorForm.operatorCompanyEmail.trim().toLowerCase();

      const isEditing = editingOperatorIndex !== null;
      const editingOperator = isEditing
        ? operators[editingOperatorIndex!]
        : null;

      const url = isEditing
        ? `${apiURL}/operators/update-operator/${editingOperator!._id}`
        : `${apiURL}/operators/create-by-organizer/${organizerId}`;

      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: operatorForm.name,
          whatsAppNumber: fullWhatsApp,
          email: fullEmail,
          companyEmail,
          accessTabs: operatorForm.accessTabs,
          allowEmails: operatorForm.allowEmails,
          canApproveExpenses: operatorForm.canApproveExpenses,
          referralEnabled: operatorForm.referralEnabled,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to save operator");
      }

      await fetchOperators(organizerId, token);
      toast({
        duration: 3000,
        title: isEditing ? "Operator updated" : "Operator added",
      });
      setOperatorDialogOpen(false);
      setOperatorForm({
        name: "",
        operatorCountryCode: "+91",
        operatorEmail: "",
        operatorCompanyEmail: "",
        operatorLocalNumber: "",
        accessTabs: [],
        allowEmails: false,
        canApproveExpenses: false,
        referralEnabled: false,
      });
      setEditingOperatorIndex(null);
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSavingOperators(false);
    }
  };

  // ✅ Delete operator via DELETE
  const handleDeleteOperator = async (operatorId: string) => {
    try {
      const token = sessionStorage.getItem("token");
      if (!token) throw new Error("Please login");
      const decoded = jwtDecode<{ sub: string }>(token);
      const organizerId = decoded.sub;

      // Backend exposes this as `/operators/delete-operator/:id` — there's
      // no bare `/operators/:id` DELETE route, so the literal segment is
      // required or the request 404s.
      const res = await fetch(
        `${apiURL}/operators/delete-operator/${operatorId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to delete operator");
      }

      await fetchOperators(organizerId, token);
      toast({ duration: 3000, title: "Operator deleted" });
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    }
  };

  // Issues a fresh referral code for this operator — links carrying the old
  // one stop crediting bookings immediately. This is the natural place an
  // organizer would come to grab/reissue an operator's code.
  const handleRegenerateReferralCode = async (operatorId: string) => {
    setRegeneratingOperatorId(operatorId);
    try {
      const token = sessionStorage.getItem("token");
      if (!token) throw new Error("Please login");
      const decoded = jwtDecode<{ sub: string }>(token);
      const organizerId = decoded.sub;

      const res = await fetch(
        `${apiURL}/operators/regenerate-referral-code/${operatorId}`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to regenerate referral code");
      }

      await fetchOperators(organizerId, token);
      toast({ duration: 3000, title: "Referral code regenerated" });
    } catch (err: any) {
      toast({
        duration: 5000,
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setRegeneratingOperatorId(null);
    }
  };

  const handleCopyReferralCode = (code: string) => {
    navigator.clipboard
      .writeText(code)
      .then(() =>
        toast({ duration: 2000, title: "Referral code copied" }),
      )
      .catch(() =>
        toast({
          duration: 3000,
          title: "Couldn't copy",
          description: "Copy the code manually instead.",
          variant: "destructive",
        }),
      );
  };

  // Notification Settings
  const [notifications, setNotifications] = useState({
    orderReceived: true,
    lowStock: true,
    // newCustomer: true,
    // productReview: true,
    // refundRequest: true,
    emailNotifications: true,
    // smsNotifications: false,
    // pushNotifications: true,
    dailyReports: true,
    weeklyReports: true,
  });

  // Store Front Settings
  const [storeFront, setStoreFront] = useState({
    customDomain: "",
    enableCustomDomain: false,
    seoTitle: "EventFlow Shop - Premium Event Products",
    seoDescription:
      "Discover premium event products and services at EventFlow Shop",
    socialMediaLinks: {
      facebook: "",
      instagram: "",
      twitter: "",
      linkedin: "",
    },
    enableChat: true,
    enableWishlist: true,
    showRecentlyViewed: true,
    enableSearch: true,
    enableFilters: true,
    productsPerPage: 20,
  });

  // const [paymentMethods, setPaymentMethods] = useState({
  //   staticQR: false,
  //   dynamicQR: false,
  //   cardPayments: false,
  // });

  // Stripe (kept as-is)
  const [stripeSettings, setStripeSettings] = useState({
    isConnected: false,
    stripeAccountId: null,
    accountHolder: "",
    panNumber: "",
    gstNumber: "",
    uenNumber: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
  });

  const [isConnectingStripe, setIsConnectingStripe] = useState(false);

  const handleSave = async () => {
    try {
      const token = sessionStorage.getItem("token");
      if (!token) {
        toast({
          duration: 5000,
          title: "Error",
          description: "Please login",
          variant: "destructive",
        });
        return;
      }

      type JwtPayload = { sub?: string; [k: string]: any };
      const decoded = jwtDecode<JwtPayload>(token);
      const id = decoded?.sub;
      if (!id) {
        toast({
          duration: 5000,
          title: "Error",
          description: "Invalid session (no id)",
          variant: "destructive",
        });
        return;
      }

      const fd = new FormData();
      // Optional textual fields to update:
      fd.append("ownerName", shopProfile.ownerName || "");
      fd.append("organizationName", shopProfile.organizationName || "");
      fd.append("email", shopProfile.email || "");
      fd.append("businessEmail", shopProfile.businessEmail || "");
      fd.append("termsAndConditions", shopProfile.termsAndConditions || "");
      fd.append("whatsAppNumber", getFullwhatsAppNumber() || "");
      fd.append("taxPercentage", shopProfile.taxPercentage.toString() || "");
      fd.append(
        "discountPercentage",
        shopProfile.discountPercentage.toString() || "",
      );

      fd.append("phone", shopProfile.phone || "");
      // Multipart can carry arrays as JSON; the backend's ValidationPipe
      // is set to strip unknown fields, so we encode as a JSON string
      // under the same key the DTO declares and a small server-side
      // hook on the organizers controller parses it back. Empty arrays
      // serialize to "[]" so the field stays in sync when all entries
      // are removed.
      // Zip numbers with their labels and drop empty-number rows together
      // so the two arrays stay index-aligned on the server / eventfront.
      const phonePairs = (shopProfile.contactPhones || [])
        .map((p, i) => ({
          phone: String(p || "").trim(),
          name: String((shopProfile.contactPhoneNames || [])[i] || "").trim(),
        }))
        .filter((x) => x.phone.length > 0);
      fd.append(
        "contactPhones",
        JSON.stringify(phonePairs.map((x) => x.phone)),
      );
      fd.append(
        "contactPhoneNames",
        JSON.stringify(phonePairs.map((x) => x.name)),
      );
      fd.append("address", shopProfile.address || "");
      fd.append("description", shopProfile.description || "");
      fd.append("GSTNumber", shopProfile.GSTNumber || "");
      fd.append(
        "hasDocVerification",
        shopProfile.hasDocVerification.toString(),
      );
      fd.append("receiptType", shopProfile.receiptType);
      fd.append("UENNumber", shopProfile.UENNumber || "");
      fd.append("whatsAppQR", shopProfile.whatsAppQR.toString());
      fd.append("instagramQR", shopProfile.instagramQR.toString());
      fd.append("dynamicQR", shopProfile.dynamicQR.toString());
      fd.append("whatsAppQRNumber", shopProfile.whatsAppQRNumber || "");
      fd.append("instagramHandle", shopProfile.instagramHandle || "");
      fd.append("country", selectedCountry);
      fd.append("businessCategory", shopProfile.businessCategory || "");
      if (shopClosedFromDate) {
        fd.append("shopClosedFromDate", shopClosedFromDate.toISOString());
      }
      if (shopClosedToDate) {
        fd.append("shopClosedToDate", shopClosedToDate.toISOString());
      }

      // Bank transfer details
      fd.append("bankTransferEnabled", String(shopProfile.bankTransferEnabled));
      fd.append("bankName", shopProfile.bankName || "");
      fd.append("bankAccountNumber", shopProfile.bankAccountNumber || "");
      fd.append("bankIfscCode", shopProfile.bankIfscCode || "");
      fd.append("bankSwiftCode", shopProfile.bankSwiftCode || "");
      fd.append("bankBranchCode", shopProfile.bankBranchCode || "");
      fd.append("bankBranch", shopProfile.bankBranch || "");
      fd.append("accountHolderName", shopProfile.accountHolderName || "");
      fd.append("bankAccountType", shopProfile.bankAccountType || "");
      fd.append("payNowId", shopProfile.payNowId || "");

      // File
      if (paymentQrFile) fd.append("paymentURL", paymentQrFile);

      const res = await fetch(`${apiURL}/organizers/profile/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          // Do NOT set Content-Type manually; let the browser set multipart boundary
        },
        body: fd,
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`Failed to update profile: ${res.status} ${txt}`);
      }

      const json = await res.json().catch(() => ({}));
      const d = json?.data || json;

      setOrganizerProfile((p) => ({
        ...p,
        ownerName: d?.name ?? p.ownerName,
        organizationName: d?.organizationName ?? p.organizationName,
        email: d?.email ?? p.email,
        businessEmail: d?.businessEmail ?? p.businessEmail,
        whatsAppNumber: d?.whatsAppNumber ?? p.whatsAppNumber,
        taxPercentage: d?.taxPercentage ?? p.taxPercentage,
        discountPercentage: d?.discountPercentage ?? p.discountPercentage,
        whatsAppQR: d?.whatsAppQR ?? p.whatsAppQR,
        instagramQR: d?.instagramQR ?? p.instagramQR,
        dynamicQR: d?.dynamicQR ?? p.dynamicQR,
        whatsAppQRNumber: d?.whatsAppQRNumber ?? p.whatsAppQRNumber,
        instagramHandle: d?.instagramHandle ?? p.instagramHandle,
        phone: d?.phone ?? p.phone,
        contactPhones: Array.isArray(d?.contactPhones)
          ? d.contactPhones
          : p.contactPhones,
        contactPhoneNames: Array.isArray(d?.contactPhoneNames)
          ? d.contactPhoneNames
          : p.contactPhoneNames,
        address: d?.address ?? p.address,
        // The "About Organizer" text on the event page reads description first,
        // then bio. Registration captures it as `bio`, so seed the Settings
        // field from bio when description is empty — otherwise the organizer
        // sees their About text on the event page but an empty field here.
        description: d?.description ?? d?.bio ?? p.description,
        receiptType: d?.receiptType ?? p.receiptType,
        termsAndConditions: d?.termsAndConditions ?? p.termsAndConditions,
        businessCategory: d?.businessCategory ?? p.businessCategory,
        paymentURL: d?.paymentURL ?? p.paymentURL,
        bankTransferEnabled: d?.bankTransferEnabled ?? p.bankTransferEnabled,
        bankName: d?.bankName ?? p.bankName,
        bankAccountNumber: d?.bankAccountNumber ?? p.bankAccountNumber,
        bankIfscCode: d?.bankIfscCode ?? p.bankIfscCode,
        bankSwiftCode: d?.bankSwiftCode ?? p.bankSwiftCode,
        bankBranchCode: d?.bankBranchCode ?? p.bankBranchCode,
        bankBranch: d?.bankBranch ?? p.bankBranch,
        accountHolderName: d?.accountHolderName ?? p.accountHolderName,
        bankAccountType: d?.bankAccountType ?? p.bankAccountType,
        payNowId: d?.payNowId ?? p.payNowId,
      }));

      if (paymentQrPreview) {
        URL.revokeObjectURL(paymentQrPreview);
        setPaymentQrPreview(null);
        setPaymentQrFile(null);
      }

      // Update global country context so all components reflect the change instantly
      setGlobalCountry(selectedCountry);

      await fetchOperators(id, token);

      toast({
        duration: 5000,
        title: "Saved",
        description: "Profile updated successfully",
      });
    } catch (e: any) {
      console.error("Save profile error", e);
      toast({
        duration: 5000,
        title: "Error",
        description: e.message || "Failed to save profile",
        variant: "destructive",
      });
    }
  };

  // const handleSaveStripe = async () => {
  //   setIsStripeLoading(true);
  //   try {
  //     const {
  //       data: { user },
  //     } = await supabase.auth.getUser();
  //     if (!user) throw new Error("Not authenticated");
  //     const { error } = await supabase.from("stripe_configs").upsert({
  //       user_id: user.id,
  //       role: "shopkeeper",
  //       stripe_secret_key: stripeSettings.secretKey,
  //       stripe_publishable_key: stripeSettings.publishableKey,
  //       is_live_mode: stripeSettings.isLiveMode,
  //       is_active: stripeSettings.isActive,
  //     });
  //     if (error) throw error;
  //     toast({ duration: 5000,
  //       title: "Stripe Settings Saved",
  //       description: "Your Stripe configuration has been updated successfully.",
  //     });
  //   } catch (error) {
  //     console.error("Error saving Stripe settings:", error);
  //     toast({ duration: 5000,
  //       title: "Error",
  //       description: "Failed to save Stripe settings. Please try again.",
  //       variant: "destructive",
  //     });
  //   } finally {
  //     setIsStripeLoading(false);
  //   }
  // };

  const loadStripeSettings = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from("stripe_configs")
        .select("*")
        .eq("user_id", user.id)
        .eq("role", "shopkeeper")
        .maybeSingle();
      if (error && error.code !== "PGRST116") throw error;
      // if (data) {
      //   setStripeSettings({
      //     secretKey: data.stripe_secret_key || "",
      //     publishableKey: data.stripe_publishable_key || "",
      //     isLiveMode: data.is_live_mode || false,
      //     isActive: data.is_active || true,
      //   });
      // }
    } catch (error) {
      console.error("Error loading Stripe settings:", error);
    }
  };

  // Load Stripe settings on component mount (kept)
  useEffect(() => {
    loadStripeSettings();
  }, []);

  // Load Shopkeeper profile on mount and fill all fields
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = sessionStorage.getItem("token");
        if (!token) return;

        // Decode JWT to get sub (shopkeeper id)
        type JwtPayload = { sub?: string; [k: string]: any };
        let decoded: JwtPayload | null = null;

        try {
          decoded = jwtDecode<JwtPayload>(token);
        } catch {
          // Fallback manual base64url decode if jwt-decode not available
          try {
            const payload = token.split(".")[1] || "";
            const b64 =
              payload.replace(/-/g, "+").replace(/_/g, "/") +
              "=".repeat((4 - (payload.length % 4)) % 4);
            decoded = JSON.parse(atob(b64));
          } catch (e) {
            console.error("Failed to decode JWT token payload", e);
            return;
          }
        }

        const id = decoded?.sub;
        if (!id) {
          console.error("JWT does not contain sub (id); cannot load profile");
          return;
        }

        const url = `${apiURL}/organizers/profile-get/${id}`;
        const res = await fetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          console.error(
            `Profile fetch failed: ${res.status} ${res.statusText} ${res.url}`,
            errText,
          );
          throw new Error(`Failed to load profile (${res.status})`);
        }

        const raw = await res.text();
        if (!raw) {
          console.warn("Profile response has empty body");
          return;
        }

        let response: any;
        try {
          response = JSON.parse(raw);
        } catch (e) {
          console.error("Profile response is not valid JSON:", raw);
          throw e;
        }

        const d = response?.data ?? response;

        setOrganizerProfile((prev) => ({
          ...prev,
          ownerName: d?.name ?? "",
          organizationName: d?.organizationName ?? "",
          email: d?.email ?? "",
          businessEmail: d?.businessEmail ?? "",
          whatsAppNumber: d?.whatsAppNumber ?? "",
          taxPercentage: d?.taxPercentage ?? 0,
          discountPercentage: d?.discountPercentage ?? 0,
          whatsAppQR: d?.whatsAppQR ?? false,
          instagramQR: d?.instagramQR ?? false,
          dynamicQR: d?.dynamicQR ?? false,
          whatsAppQRNumber: d?.whatsAppQRNumber ?? "",
          instagramHandle: d?.instagramHandle ?? "",
          phone: d?.phone ?? "",
          contactPhones: Array.isArray(d?.contactPhones) ? d.contactPhones : [],
          contactPhoneNames: Array.isArray(d?.contactPhoneNames)
            ? d.contactPhoneNames
            : [],
          address: d?.address ?? "",
          GSTNumber: d?.GSTNumber ?? "",
          UENNumber: d?.UENNumber ?? "",
          receiptType: d?.receiptType ?? "",
          termsAndConditions: d?.termsAndConditions ?? "",
          hasDocVerification: d?.hasDocVerification ?? "",
          description: d?.description ?? "",
          businessCategory: d?.businessCategory ?? "",
          shopClosedFromDate: d?.shopClosedFromDate,
          shopClosedToDate: d?.shopClosedToDate,
          paymentURL: d?.paymentURL ?? "",
          bankTransferEnabled: d?.bankTransferEnabled ?? false,
          bankName: d?.bankName ?? "",
          bankAccountNumber: d?.bankAccountNumber ?? "",
          bankIfscCode: d?.bankIfscCode ?? "",
          bankSwiftCode: d?.bankSwiftCode ?? "",
          bankBranchCode: d?.bankBranchCode ?? "",
          bankBranch: d?.bankBranch ?? "",
          accountHolderName: d?.accountHolderName ?? "",
          bankAccountType: d?.bankAccountType ?? "",
          payNowId: d?.payNowId ?? "",
        }));

        setSelectedCountry(d?.country || "IN");
        setGlobalCountry(d?.country || "IN");

        setOrganizerClosedFromDate(
          d?.shopClosedFromDate ? new Date(d?.shopClosedFromDate) : undefined,
        );
        setOrganizerClosedToDate(
          d?.shopClosedToDate ? new Date(d?.shopClosedToDate) : undefined,
        );

        await fetchOperators(id, token);
      } catch (err) {
        console.error("Failed to load shopkeeper profile:", err);
      }
    };

    fetchProfile();
  }, []);

  const daysOfWeek = [
    { key: "monday", label: "Monday" },
    { key: "tuesday", label: "Tuesday" },
    { key: "wednesday", label: "Wednesday" },
    { key: "thursday", label: "Thursday" },
    { key: "friday", label: "Friday" },
    { key: "saturday", label: "Saturday" },
    { key: "sunday", label: "Sunday" },
  ];

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b py-4 -mx-6 px-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("Settings")}</h1>
            <p className="text-muted-foreground max-w-auto">
              Configure your Organization and business settings
            </p>
          </div>
          {/* ✅ SAVE BUTTON */}
          <div className="flex flex-col items-end">
            <Button
              onClick={handleSave}
              className="w-full sm:w-auto px-8 py-6 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-200"
            >
              Save Profile
            </Button>
          </div>
        </div>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto sm:grid sm:grid-cols-6 [&>*]:shrink-0">
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <Store className="w-4 h-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="subscription" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            Subscription
          </TabsTrigger>
          <TabsTrigger value="operator" className="flex items-center gap-2">
            <UserPlus2 className="w-4 h-4" />
            Operator
          </TabsTrigger>
          <TabsTrigger value="membership" className="flex items-center gap-2">
            <Award className="w-4 h-4" />
            Membership
          </TabsTrigger>
          {/* <TabsTrigger value="branding" className="flex items-center gap-2">
            <Palette className="w-4 h-4" />
            Branding
          </TabsTrigger> */}
          {/* <TabsTrigger value="products" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            Products
          </TabsTrigger> */}
          <TabsTrigger value="payments" className="flex items-center gap-2">
            <CreditCard className="w-4 h-4" />
            Payments
          </TabsTrigger>
          <TabsTrigger value="combox" className="flex items-center gap-2">
            <Plug className="w-4 h-4" />
            ComBox
          </TabsTrigger>
          {/* <TabsTrigger value="receipts" className="flex items-center gap-2">
            <ReceiptTextIcon className="w-4 h-4" />
            Receipts
          </TabsTrigger> */}
          {/* <TabsTrigger value="shipping" className="flex items-center gap-2">
            <Truck className="w-4 h-4" />
            Shipping
          </TabsTrigger> */}
          {/* <TabsTrigger
            value="notifications"
            className="flex items-center gap-2"
          >
            <Bell className="w-4 h-4" />
            Notifications
          </TabsTrigger> */}
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("Profile")}</CardTitle>
              {/* <CardDescription>{t("Manage Organizer details and public info")}</CardDescription> */}
            </CardHeader>

            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* COUNTRY SELECTION */}

              {/* ✅ ENTIRE SECTION - BLUR CONTENT BUT SHOW VALUES */}
              {shopProfile.hasDocVerification ? (
                /* ✅ VERIFIED - BLURRED BUT VISIBLE CONTENT */
                <div className="md:col-span-2 space-y-4">
                  {/* ✅ HEADER */}
                  <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 dark:bg-green-500/20 rounded-lg flex items-center justify-center">
                        <CreditCard className="w-5 h-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg text-green-800 dark:text-green-300">{t("Document Verified \u2713")}</h3>
                        <p className="text-sm text-green-600 dark:text-green-400">
                          Secure & protected
                        </p>
                      </div>
                    </div>
                    {/* <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="border border-green-300 dark:border-green-500/40 hover:bg-green-100 dark:hover:bg-green-500/20 text-green-700 dark:text-green-300"
                      onClick={() => {
                        setOrganizerProfile({
                          ...shopProfile,
                          hasDocVerification: false,
                        });
                        setGstVerified(false);
                        setUenVerified(false);
                        setGstError("");
                        setUenError("");
                      }}
                    >
                      Edit
                    </Button> */}
                  </div>

                  {/* ✅ BLURRED COUNTRY - SHOW SELECTED VALUE */}
                  <div className="grid gap-2 p-4 bg-muted border border-border rounded-lg">
                    <Label className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <Globe className="w-4 h-4" />
                      Country
                    </Label>
                    <div className="flex items-center gap-3 p-3 bg-background border rounded-md opacity-60">
                      <Globe className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium text-muted-foreground">
                        {countries.find((c) => c.code === selectedCountry)
                          ?.name || "India"}
                        (
                        {countries.find((c) => c.code === selectedCountry)
                          ?.dialCode || "+91"}
                        )
                      </span>
                    </div>
                  </div>

                  {/* ✅ BLURRED NUMBER - SHOW ACTUAL VALUE */}
                  <div className="grid gap-2 p-4 bg-muted border border-border rounded-lg">
                    <Label className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <CreditCard className="w-4 h-4" />
                      {selectedCountry === "IN" ? "GST Number" : "UEN Number"}
                    </Label>
                    <div className="flex items-center justify-between p-3 bg-background border rounded-md opacity-60">
                      <div className="flex items-center gap-3">
                        <CreditCard className="w-4 h-4 text-muted-foreground" />
                        <span className="font-mono text-lg font-semibold text-muted-foreground tracking-wider">
                          {selectedCountry === "IN"
                            ? shopProfile.GSTNumber
                            : shopProfile.UENNumber}
                        </span>
                      </div>
                      <Badge className="bg-green-100 dark:bg-green-500/20 text-green-800 dark:text-green-300 border-green-200 dark:border-green-500/30">
                        Verified
                      </Badge>
                    </div>
                  </div>
                </div>
              ) : (
                /* ✅ NOT VERIFIED - FULLY EDITABLE (your original code) */
                <>
                  {/* COUNTRY SELECTION */}
                  <div className="grid gap-2">
                    <Label
                      htmlFor="country"
                      className="flex items-center gap-2"
                    >
                      <Globe className="w-4 h-4" />
                      Country
                    </Label>
                    <Select
                      value={selectedCountry}
                      onValueChange={(value) => {
                        setSelectedCountry(value);
                        setOrganizerProfile({
                          ...shopProfile,
                          country: value,
                          GSTNumber: "",
                          UENNumber: "",
                        });
                      }}
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={t("Select a country")} />
                      </SelectTrigger>
                      <SelectContent>
                        {countries.map((country) => (
                          <SelectItem key={country.code} value={country.code}>
                            {country.name} ({country.dialCode})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* GST NUMBER */}
                  {selectedCountry === "IN" && (
                    <div className="grid gap-2 p-4 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg md:col-span-2">
                      <Label
                        htmlFor="gstNumber"
                        className="flex items-center gap-2 font-semibold"
                      >
                        <CreditCard className="w-4 h-4" />
                        GST Number (15 characters)
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          id="gstNumber"
                          value={shopProfile.GSTNumber || ""}
                          onChange={(e) =>
                            setOrganizerProfile({
                              ...shopProfile,
                              GSTNumber: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="e.g., 22AABCT1234A1Z0"
                          maxLength={15}
                          className="uppercase font-mono"
                          disabled={gstVerified}
                        />
                        {!gstVerified && (
                          <Button
                            type="button"
                            onClick={() =>
                              handleVerifyGST(shopProfile.GSTNumber)
                            }
                            disabled={!shopProfile.GSTNumber || gstVerifying}
                            className="whitespace-nowrap"
                          >
                            {gstVerifying ? "Verifying..." : "Verify"}
                          </Button>
                        )}
                      </div>
                      {gstError && (
                        <p className="text-xs text-red-600 dark:text-red-400">{gstError}</p>
                      )}
                      {gstVerified && (
                        <p className="text-xs text-green-600 dark:text-green-400">
                          ✓ GST verified successfully. Save profile to secure
                          it.
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Your GST Identification Number (GSTIN)
                      </p>
                    </div>
                  )}

                  {/* UEN NUMBER */}
                  {selectedCountry === "SG" && (
                    <div className="grid gap-2 p-4 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg md:col-span-2">
                      <Label
                        htmlFor="uenNumber"
                        className="flex items-center gap-2 font-semibold"
                      >
                        <CreditCard className="w-4 h-4" />
                        UEN Number (9-10 characters)
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          id="uenNumber"
                          value={shopProfile.UENNumber || ""}
                          onChange={(e) =>
                            setOrganizerProfile({
                              ...shopProfile,
                              UENNumber: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="e.g., 123456789A"
                          maxLength={10}
                          className="uppercase font-mono"
                          disabled={uenVerified}
                        />
                        <Button
                          type="button"
                          onClick={() => setPayNowVerifyOpen(true)}
                          disabled={!shopProfile.UENNumber}
                          className="whitespace-nowrap"
                        >
                          Verify
                        </Button>
                      </div>
                      {uenError && (
                        <p className="text-xs text-red-600 dark:text-red-400">{uenError}</p>
                      )}
                      {uenVerified && (
                        <p className="text-xs text-green-600 dark:text-green-400">
                          ✓ UEN verified successfully. Save profile to secure
                          it.
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Your Unique Entity Number (UEN)
                      </p>

                      {/* Live $1 PayNow dynamic QR — scan to confirm the UEN
                          routes to your own account. */}
                      <Dialog
                        open={payNowVerifyOpen}
                        onOpenChange={setPayNowVerifyOpen}
                      >
                        <DialogContent className="max-w-sm">
                          <DialogHeader>
                            <DialogTitle>{t("Verify PayNow (SGD 1.00)")}</DialogTitle>
                            <DialogDescription>
                              Scan this QR with your banking app and confirm the
                              payee name is your business. It's a live SGD 1.00
                              PayNow transfer to your UEN.
                            </DialogDescription>
                          </DialogHeader>
                          {(() => {
                            const qrUrl = buildPayNowQrUrl({
                              organizer: { UENNumber: shopProfile.UENNumber },
                              amount: "1.00",
                              company: shopProfile.organizationName || "",
                              refId: "UEN-VERIFY",
                              editable: false,
                            });
                            const payee = describePayNowPayee({
                              UENNumber: shopProfile.UENNumber,
                            });
                            return qrUrl ? (
                              <div className="flex flex-col items-center gap-3 py-2">
                                <img
                                  src={qrUrl}
                                  alt="PayNow $1 verification QR"
                                  className="w-64 h-64 object-contain border rounded-lg bg-background"
                                />
                                {payee && (
                                  <p className="text-sm font-medium">
                                    Paying to {payee}
                                  </p>
                                )}
                                <p className="text-xs text-muted-foreground text-center">
                                  Amount: SGD 1.00 — if your bank app shows your
                                  own business name as the payee, your UEN is set
                                  up correctly.
                                </p>
                              </div>
                            ) : (
                              <p className="text-sm text-red-600 dark:text-red-400 py-2">
                                Enter a valid UEN number first.
                              </p>
                            );
                          })()}
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setPayNowVerifyOpen(false)}
                            >
                              Close
                            </Button>
                            <Button
                              type="button"
                              onClick={() => {
                                setUenVerified(true);
                                setUenError("");
                                setPayNowVerifyOpen(false);
                                toast({
                                  duration: 4000,
                                  title: "✓ UEN verified",
                                  description:
                                    "Confirmed via PayNow. Save your profile to secure it.",
                                });
                              }}
                            >
                              It's correct — mark verified
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  )}
                </>
              )}

              {/* ✅ GST/UEN VERIFICATION DETAILS BOX */}
              {shopProfile.hasDocVerification && gstDetails && (
                <div className="md:col-span-2 space-y-4">
                  {/* ✅ HEADER */}
                  <div className="flex items-center justify-between p-4 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 dark:bg-blue-500/20 rounded-lg flex items-center justify-center">
                        <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg text-blue-800 dark:text-blue-300">{t("Verification Details")}</h3>
                        <p className="text-sm text-blue-600 dark:text-blue-400">
                          Official business information
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* ✅ BUSINESS INFO CARD */}
                  <Card className="border-blue-200 dark:border-blue-500/30">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Building className="w-5 h-5" />
                        Business Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <span className="text-xs text-muted-foreground font-medium">
                            Legal Name
                          </span>
                          <p className="font-semibold">
                            {gstDetails.taxpayerInfo?.lgnm || "N/A"}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground font-medium">
                            Trade Name
                          </span>
                          <p className="font-semibold">
                            {gstDetails.taxpayerInfo?.tradeNam || "N/A"}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground font-medium">
                            Status
                          </span>
                          <Badge className="bg-green-100 dark:bg-green-500/20 text-green-800 dark:text-green-300">
                            {gstDetails.taxpayerInfo?.sts || "N/A"}
                          </Badge>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground font-medium">
                            Entity Type
                          </span>
                          <p>{gstDetails.taxpayerInfo?.ctb || "N/A"}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground font-medium">
                            PAN
                          </span>
                          <p className="font-mono">
                            {gstDetails.taxpayerInfo?.panNo || "N/A"}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground font-medium">
                            Registered
                          </span>
                          <p>{gstDetails.taxpayerInfo?.rgdt || "N/A"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* ✅ ADDRESS CARD */}
                  <Card className="border-blue-200 dark:border-blue-500/30">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <MapPin className="w-5 h-5" />
                        Principal Address
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg">
                        <p className="font-mono text-sm tracking-wide text-foreground">
                          {gstDetails.taxpayerInfo?.pradr?.addr?.bno || ""}{" "}
                          {gstDetails.taxpayerInfo?.pradr?.addr?.st || ""},{" "}
                          {gstDetails.taxpayerInfo?.pradr?.addr?.loc || ""},{" "}
                          {gstDetails.taxpayerInfo?.pradr?.addr?.dst || ""}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {gstDetails.taxpayerInfo?.pradr?.addr?.stcd || ""} -{" "}
                          {gstDetails.taxpayerInfo?.pradr?.addr?.pncd || ""}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-muted-foreground font-medium">
                            Jurisdiction
                          </span>
                          <p>{gstDetails.taxpayerInfo?.stj || "N/A"}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground font-medium">
                            Nature
                          </span>
                          <p>{gstDetails.taxpayerInfo?.pradr?.ntr || "N/A"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* OWNER NAME */}
              <div>
                <Label>{t("Owner Name")}</Label>
                <Input
                  value={shopProfile.ownerName}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      ownerName: e.target.value,
                    }))
                  }
                  placeholder={t("Owner full name")}
                />
              </div>

              {/* SHOP NAME */}
              <div>
                <Label>{t("Organization Name")}</Label>
                <Input
                  value={shopProfile.organizationName}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      organizationName: e.target.value,
                    }))
                  }
                  placeholder={t("Business or storefront name")}
                />
              </div>

              {/* PRIMARY EMAIL */}
              <div>
                <Label>{t("Primary Email")}</Label>
                <Input
                  type="email"
                  value={shopProfile.email}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      email: e.target.value,
                    }))
                  }
                  placeholder="owner@example.com"
                />
              </div>

              {/* BUSINESS EMAIL */}
              <div>
                <Label>{t("Business Email")}</Label>
                <Input
                  type="email"
                  value={shopProfile.businessEmail}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      businessEmail: e.target.value,
                    }))
                  }
                  placeholder="business@example.com"
                />
              </div>

              {/* WhatsApp Number with Country Code and Verification */}
              <div>
                <Label className="flex items-center justify-between mb-2">
                  <span>WhatsApp Number *</span>
                  {whatsappVerified && (
                    <Badge variant="default" className="ml-2">
                      Verified
                    </Badge>
                  )}
                </Label>
                <div className="flex items-center space-x-2">
                  <div className="w-32">
                    <Select value={countryCode} onValueChange={setCountryCode}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("Code")} />
                      </SelectTrigger>
                      <SelectContent>
                        {loadingCountries ? (
                          <SelectItem value="loading" disabled>
                            Loading...
                          </SelectItem>
                        ) : (
                          countries
                            .filter(
                              (country) =>
                                country.dialCode &&
                                country.dialCode.trim() !== "",
                            )
                            .map((country) => (
                              <SelectItem
                                key={`${country.code}-${country.dialCode}`}
                                value={country.dialCode}
                              >
                                {country.name} {country.dialCode}
                              </SelectItem>
                            ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    type="tel"
                    placeholder={t("Enter number")}
                    value={whatsAppNumber}
                    onChange={(e) =>
                      setwhatsAppNumber(e.target.value.replace(/\D/g, ""))
                    }
                    className="flex-grow"
                  />
                </div>
              </div>

              {/* CONTACT PHONES — multi-entry. Each row has a country
                  dropdown (dial code) + a number input + a remove button.
                  Composed strings go into the contactPhones array; the
                  first entry doubles as the legacy `phone` field for
                  back-compat. The eventfront's contact card renders the
                  whole array. */}
              <div>
                <Label>{t("Phone numbers")}</Label>
                <p className="text-[11px] text-muted-foreground mb-2">
                  Add as many contact numbers as you want — they'll show up
                  on your event pages.
                </p>
                <div className="space-y-2">
                  {(shopProfile.contactPhones.length > 0
                    ? shopProfile.contactPhones
                    : [""]
                  ).map((entry, idx) => {
                    // Each stored string is `<dialCode> <digits>`. We
                    // split on the first space when hydrating so the
                    // dropdown / input stay in sync without needing a
                    // separate side state.
                    const sp = (entry || "").indexOf(" ");
                    const dial =
                      sp > 0 ? entry.slice(0, sp) : entry.startsWith("+")
                        ? entry
                        : "+91";
                    const digits = sp > 0 ? entry.slice(sp + 1).trim() : "";
                    const label = (shopProfile.contactPhoneNames || [])[idx] || "";
                    const writeRow = (nextDial: string, nextDigits: string) => {
                      const next = [...shopProfile.contactPhones];
                      const composed = `${nextDial} ${nextDigits}`.trim();
                      if (shopProfile.contactPhones.length === 0) {
                        next.push(composed);
                      } else {
                        next[idx] = composed;
                      }
                      setOrganizerProfile((p) => ({
                        ...p,
                        contactPhones: next,
                      }));
                    };
                    const writeName = (nextName: string) => {
                      const names = [...(shopProfile.contactPhoneNames || [])];
                      while (names.length <= idx) names.push("");
                      names[idx] = nextName;
                      setOrganizerProfile((p) => ({
                        ...p,
                        contactPhoneNames: names,
                      }));
                    };
                    return (
                      <div
                        key={idx}
                        className="rounded-lg border bg-background p-2.5 space-y-2"
                      >
                        {/* Label for this number — e.g. "Reception", a name */}
                        <Input
                          placeholder={t("Name / label (e.g. Reception, EventSH)")}
                          value={label}
                          onChange={(e) => writeName(e.target.value)}
                          className="h-8 text-sm"
                        />
                        <div className="flex items-center gap-2">
                          <div className="w-32 flex-shrink-0">
                            <Select
                              value={dial}
                              onValueChange={(v) => writeRow(v, digits)}
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder={t("Code")} />
                              </SelectTrigger>
                              <SelectContent>
                                {loadingCountries ? (
                                  <SelectItem value="loading" disabled>
                                    Loading...
                                  </SelectItem>
                                ) : (
                                  countries
                                    .filter(
                                      (c) =>
                                        c.dialCode && c.dialCode.trim() !== "",
                                    )
                                    .map((c) => (
                                      <SelectItem
                                        key={`${c.code}-${c.dialCode}`}
                                        value={c.dialCode}
                                      >
                                        {c.name} {c.dialCode}
                                      </SelectItem>
                                    ))
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                          <Input
                            type="tel"
                            inputMode="numeric"
                            placeholder={t("Enter number")}
                            value={digits}
                            onChange={(e) =>
                              writeRow(dial, e.target.value.replace(/\D/g, ""))
                            }
                            className="flex-grow"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 shrink-0"
                            onClick={() => {
                              const next = shopProfile.contactPhones.filter(
                                (_, i) => i !== idx,
                              );
                              const nextNames = (
                                shopProfile.contactPhoneNames || []
                              ).filter((_, i) => i !== idx);
                              setOrganizerProfile((p) => ({
                                ...p,
                                contactPhones: next,
                                contactPhoneNames: nextNames,
                              }));
                            }}
                            title="Remove this number"
                          >
                            <Trash className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setOrganizerProfile((p) => ({
                        ...p,
                        contactPhones: [...(p.contactPhones || []), ""],
                        contactPhoneNames: [...(p.contactPhoneNames || []), ""],
                      }))
                    }
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add phone
                  </Button>
                </div>
              </div>

              {/* ADDRESS */}
              <div className="md:col-span-2">
                <Label>{t("Address")}</Label>
                <Textarea
                  value={shopProfile.address}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      address: e.target.value,
                    }))
                  }
                  placeholder={t("Full business address")}
                />
              </div>

              {/* BUSINESS CATEGORY */}
              <div className="md:col-span-2">
                <Label>{t("Category")}</Label>
                {showAddCategory ? (
                  <div className="flex gap-2">
                    <Input
                      autoFocus
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCategory();
                        } else if (e.key === "Escape") {
                          setShowAddCategory(false);
                          setNewCategoryName("");
                        }
                      }}
                      placeholder={t("New category name")}
                      maxLength={50}
                      disabled={savingCategory}
                    />
                    <Button
                      type="button"
                      onClick={handleAddCategory}
                      disabled={savingCategory || !newCategoryName.trim()}
                    >
                      {savingCategory ? "Saving..." : "Save"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowAddCategory(false);
                        setNewCategoryName("");
                      }}
                      disabled={savingCategory}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Select
                    value={shopProfile.businessCategory}
                    onValueChange={(val) =>
                      setOrganizerProfile((p) => ({
                        ...p,
                        businessCategory: val,
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("Select a category")} />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">
                          Loading...
                        </div>
                      ) : (
                        categories.map((c) => (
                          <SelectItem key={c._id} value={c.name}>
                            {c.name}
                          </SelectItem>
                        ))
                      )}
                      <div className="border-t my-1" />
                      <button
                        type="button"
                        className="w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm hover:bg-accent text-primary font-medium"
                        onMouseDown={(e) => {
                          // Prevent Radix Select from swallowing the click as a selection
                          e.preventDefault();
                          e.stopPropagation();
                          setShowAddCategory(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        Add new category
                      </button>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* TAX PERCENTAGE */}
              <div>
                <Label>{t("Tax %")}</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={shopProfile.taxPercentage}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      taxPercentage: parseFloat(e.target.value),
                    }))
                  }
                  placeholder="e.g., 5.0"
                />
              </div>

              {/* DESCRIPTION — shown publicly in "About Organizer" on the
                  event page (this is the same text captured at registration). */}
              <div className="md:col-span-2">
                <Label>{t("Description (About Organizer)")}</Label>
                <Textarea
                  value={shopProfile.description}
                  onChange={(e) =>
                    setOrganizerProfile((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Tell visitors about your organization — this appears in the “About Organizer” section on your event page."
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Shown publicly in the “About Organizer” section of your event
                  page.
                </p>
              </div>

              <div className="md:col-span-2">
                <Label className="mb-2 block">{t("Terms & Conditions")}</Label>
                <div className="bg-background dark:bg-slate-950 rounded-md">
                  <Suspense
                    fallback={
                      <div className="h-[150px] border rounded-md animate-pulse bg-muted" />
                    }
                  >
                    <ReactQuill
                      theme="snow"
                      value={shopProfile.termsAndConditions || ""}
                      modules={modules}
                      onChange={(content) =>
                        setOrganizerProfile((p) => ({
                          ...p,
                          termsAndConditions: content,
                        }))
                      }
                      placeholder="e.g. 1. Goods once sold are not returnable."
                      className="[&_.ql-editor]:min-h-[150px] [&_.ql-container]:rounded-b-md [&_.ql-toolbar]:rounded-t-md text-black dark:text-white"
                    />
                  </Suspense>
                </div>
                {/* <p className="text-xs text-muted-foreground mt-2">
                  These terms will appear at the bottom of your generated
                  invoices.
                </p> */}
              </div>
            </CardContent>
          </Card>

          {/* ---- Personal / custom sending email ----
               Only rendered when the subscription plan includes the
               "Customize Email" module. */}
          {customEmailInPlan && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Personal Email (custom sender)
              </CardTitle>
              <CardDescription>
                By default all emails to your exhibitors, attendees and
                operators are sent from <strong>admin@eventsh.com</strong>.
                Enable this to send them from your own email address instead.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium text-sm">Use my own email</p>
                  <p className="text-xs text-muted-foreground">
                    When off, emails are sent from admin@eventsh.com.
                  </p>
                </div>
                <Switch
                  checked={emailCfg.enabled}
                  onCheckedChange={(v) =>
                    setEmailCfg((p) => ({ ...p, enabled: v }))
                  }
                />
              </div>

              <div className="rounded-md bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                For your emails to arrive (and not land in spam), you must enter
                your mailbox's SMTP details below — these come from your email
                provider (e.g. a Gmail App Password, or your Hostinger / Outlook
                SMTP). Use <strong>Send test email</strong> to confirm it works
                before saving.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("From name")}</Label>
                  <Input
                    value={emailCfg.fromName}
                    onChange={(e) =>
                      setEmailCfg((p) => ({ ...p, fromName: e.target.value }))
                    }
                    placeholder="e.g. Jicama Tech"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("From email")}</Label>
                  <Input
                    type="email"
                    value={emailCfg.fromEmail}
                    onChange={(e) =>
                      setEmailCfg((p) => ({ ...p, fromEmail: e.target.value }))
                    }
                    placeholder="events@yourdomain.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("SMTP host")}</Label>
                  <Input
                    value={emailCfg.smtpHost}
                    onChange={(e) =>
                      setEmailCfg((p) => ({ ...p, smtpHost: e.target.value }))
                    }
                    placeholder="smtp.hostinger.com"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>{t("SMTP port")}</Label>
                    <Input
                      type="number"
                      value={emailCfg.smtpPort}
                      onChange={(e) =>
                        setEmailCfg((p) => ({
                          ...p,
                          smtpPort: parseInt(e.target.value) || 465,
                          smtpSecure: (parseInt(e.target.value) || 465) === 465,
                        }))
                      }
                      placeholder="465"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("SSL")}</Label>
                    <div className="flex items-center h-10">
                      <Switch
                        checked={emailCfg.smtpSecure}
                        onCheckedChange={(v) =>
                          setEmailCfg((p) => ({ ...p, smtpSecure: v }))
                        }
                      />
                      <span className="ml-2 text-xs text-muted-foreground">
                        {emailCfg.smtpSecure ? "On (port 465)" : "Off (587)"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("SMTP username")}</Label>
                  <Input
                    value={emailCfg.smtpUser}
                    onChange={(e) =>
                      setEmailCfg((p) => ({ ...p, smtpUser: e.target.value }))
                    }
                    placeholder="usually your full email address"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    SMTP password{" "}
                    {emailCfgHasPassword && (
                      <span className="text-[11px] text-emerald-600">
                        (saved — click the eye to view)
                      </span>
                    )}
                  </Label>
                  <div className="relative">
                    <Input
                      type={showSmtpPass ? "text" : "password"}
                      value={emailCfg.smtpPass}
                      onChange={(e) =>
                        setEmailCfg((p) => ({ ...p, smtpPass: e.target.value }))
                      }
                      placeholder="app password / SMTP password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSmtpPass((v) => !v)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                      aria-label={showSmtpPass ? "Hide password" : "Show password"}
                      title={showSmtpPass ? "Hide password" : "Show password"}
                    >
                      {showSmtpPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:items-end pt-2 border-t">
                <div className="space-y-1.5 flex-1">
                  <Label>{t("Send a test email to")}</Label>
                  <Input
                    type="email"
                    value={emailTestTo}
                    onChange={(e) => setEmailTestTo(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={sendTestEmail}
                  disabled={emailCfgTesting}
                >
                  {emailCfgTesting ? "Sending…" : "Send test email"}
                </Button>
                <Button
                  type="button"
                  onClick={saveEmailConfig}
                  disabled={emailCfgSaving}
                >
                  {emailCfgSaving ? "Saving…" : "Save email settings"}
                </Button>
              </div>
            </CardContent>
          </Card>
          )}

          {/* ---- WhatsApp Connection (the organizer's own number) ----
               Every attendee/vendor message — tickets, booking updates,
               approvals, campaigns — goes out from the number linked here,
               alongside the email. Locked mode shows the upgrade prompt and
               still lets a previously linked phone be switched off/unlinked. */}
          <WhatsAppSettings locked={!whatsappConnectInPlan} />
        </TabsContent>

        <TabsContent value="subscription" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                Subscription Plan
              </CardTitle>
              <CardDescription>{t("Your current plan and what's included")}</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingSubscription ? (
                <div className="flex items-center justify-center py-8">
                  <Loader className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : !subscription?.subscribed ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ShieldCheck className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-lg font-medium">No Active Plan</p>
                  <p className="text-sm mt-1 mb-4">
                    Choose a plan to get started.
                  </p>
                  <Button onClick={openChangePlan}>Browse Plans</Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Plan summary banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-primary/5 border border-primary/20">
                    <div>
                      <h3 className="text-xl font-bold text-primary">
                        {subscription.planName || "—"}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {selectedCountry === "IN" || selectedCountry === "India"
                          ? `₹${subscription.pricePaid || 0}`
                          : `$${subscription.pricePaid || 0}`}
                        {subscription.validityType === "date" &&
                        subscription.validUntil
                          ? ` / valid until ${new Date(
                              subscription.validUntil,
                            ).toLocaleDateString(undefined, {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              timeZone: "UTC",
                            })}`
                          : subscription.validityInDays
                            ? ` / ${subscription.validityInDays} days`
                            : ""}
                      </p>
                      {subscription.description && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {subscription.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          subscription.fullyLapsed
                            ? "destructive"
                            : subscription.inGracePeriod
                              ? "destructive"
                              : "default"
                        }
                        className="text-sm px-3 py-1 w-fit"
                      >
                        {subscription.inGracePeriod
                          ? `Grace: ${subscription.graceDaysLeft}d left`
                          : subscription.fullyLapsed
                            ? "Expired"
                            : subscription.daysLeft > 0
                              ? `${subscription.daysLeft} day${subscription.daysLeft === 1 ? "" : "s"} left`
                              : "Active"}
                      </Badge>
                      <Button size="sm" onClick={openChangePlan}>
                        Change Plan
                      </Button>
                    </div>
                  </div>

                  {subscription.inGracePeriod && (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-sm text-amber-900 dark:text-amber-200">
                      Your plan expired but you're in a{" "}
                      {subscription.gracePeriodDays}-day grace window —{" "}
                      <strong>
                        {subscription.graceDaysLeft} day
                        {subscription.graceDaysLeft === 1 ? "" : "s"}
                      </strong>{" "}
                      left before features start getting locked. Renew or switch
                      to keep going uninterrupted.
                    </div>
                  )}
                  {subscription.fullyLapsed && (
                    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-sm text-red-800 dark:text-red-300">
                      Your plan has expired and the grace window is over. Renew
                      or switch to a new plan to restore premium features.
                    </div>
                  )}

                  {/* Dates */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3 rounded-lg border">
                      <p className="text-xs text-muted-foreground">
                        Start Date
                      </p>
                      <p className="font-medium">
                        {subscription.planStartDate
                          ? new Date(
                              subscription.planStartDate,
                            ).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })
                          : "—"}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border">
                      <p className="text-xs text-muted-foreground">
                        Expiry Date
                      </p>
                      <p className="font-medium">
                        {subscription.planExpiryDate
                          ? new Date(
                              subscription.planExpiryDate,
                            ).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Features list */}
                  {subscription.features?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2">{t("Features")}</h4>
                      <div className="flex flex-wrap gap-2">
                        {subscription.features.map((f: string, i: number) => (
                          <Badge key={i} variant="secondary">
                            {f}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Modules grid */}
                  {subscription.modules &&
                    Object.keys(subscription.modules).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-3">{t("Module Access")}</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {[
                            { key: "events", label: "Events" },
                            { key: "tickets", label: "Tickets" },
                            { key: "stalls", label: "Stalls" },
                            {
                              key: "speakerRequests",
                              label: "Speaker Requests",
                            },
                            {
                              key: "roundTableBookings",
                              label: "Round Table Bookings",
                            },
                            { key: "razorpay", label: "Razorpay" },
                            { key: "coupons", label: "Coupons" },
                            { key: "storefront", label: "Storefront" },
                            {
                              key: "customDomain",
                              label: "Custom Domain",
                            },
                            { key: "analytics", label: "Analytics" },
                            { key: "crm", label: "CRM" },
                            { key: "whatsappQR", label: "WhatsApp QR" },
                            { key: "instagram", label: "Instagram" },
                            { key: "operators", label: "Operators" },
                            {
                              key: "membership",
                              label: "Exhibitor Membership",
                            },
                            { key: "feedback", label: "Feedback" },
                            {
                              key: "customEmail",
                              label: "Customize Email (own sender)",
                            },
                            {
                              key: "whatsappConnect",
                              label: "WhatsApp Connection (own number)",
                            },
                            {
                              key: "whatsappCampaign",
                              label: "WhatsApp Campaigns",
                            },
                          ].map((m) => {
                            const cfg = subscription.modules[m.key];
                            const on = !!cfg?.enabled;
                            // Feedback: list which audiences the plan covers.
                            const audienceLabels =
                              m.key === "feedback" && on && cfg?.audiences
                                ? [
                                    ["visitor", "Visitors"],
                                    ["exhibitor", "Exhibitors"],
                                    ["speaker", "Speakers"],
                                    ["roundTable", "Round Tables"],
                                  ]
                                    .filter(([k]) => !!cfg.audiences[k])
                                    .map(([, l]) => l)
                                : [];
                            return (
                              <div
                                key={m.key}
                                className={`px-3 py-2 rounded-lg border ${
                                  on
                                    ? "bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/30"
                                    : "bg-muted border-border opacity-60"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">{m.label}</span>
                                  <div className="flex items-center gap-2">
                                    {cfg?.limit > 0 && on && (
                                      <span className="text-xs text-muted-foreground">
                                        Limit: {cfg.limit}
                                      </span>
                                    )}
                                    <Badge
                                      variant={on ? "default" : "secondary"}
                                      className="text-[10px] px-1.5 py-0"
                                    >
                                      {on ? "ON" : "OFF"}
                                    </Badge>
                                  </div>
                                </div>
                                {audienceLabels.length > 0 && (
                                  <p className="text-[11px] text-muted-foreground mt-1">
                                    {audienceLabels.join(", ")}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Change Plan Dialog */}
          <Dialog open={changePlanOpen} onOpenChange={setChangePlanOpen}>
            <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{t("Choose a Plan")}</DialogTitle>
                <DialogDescription>
                  Select a plan to switch to. You'll be moved to the new plan
                  immediately and the validity timer resets.
                </DialogDescription>
              </DialogHeader>
              {loadingPlans ? (
                <div className="py-12 text-center">
                  <Loader className="h-6 w-6 animate-spin text-primary mx-auto" />
                </div>
              ) : availablePlans.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p>No plans available right now.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                  {availablePlans.map((plan: any) => {
                    const isCurrent = subscription?.planId === plan._id;
                    return (
                      <Card
                        key={plan._id}
                        className={`relative ${
                          plan.isDefault ? "ring-2 ring-amber-400" : ""
                        } ${isCurrent ? "ring-2 ring-primary" : ""}`}
                      >
                        {plan.isDefault && !isCurrent && (
                          <div className="absolute -top-2 left-1/2 -translate-x-1/2">
                            <Badge className="bg-amber-500 text-white text-xs">
                              Default
                            </Badge>
                          </div>
                        )}
                        {isCurrent && (
                          <div className="absolute -top-2 left-1/2 -translate-x-1/2">
                            <Badge className="text-xs">Current</Badge>
                          </div>
                        )}
                        <CardHeader className="pb-2">
                          <CardTitle className="text-lg">
                            {plan.planName}
                          </CardTitle>
                          {plan.description && (
                            <CardDescription>
                              {plan.description}
                            </CardDescription>
                          )}
                          <div className="text-2xl font-bold pt-1">
                            {selectedCountry === "IN" && plan.priceINR
                              ? `₹${plan.priceINR}`
                              : `$${plan.price}`}
                            <span className="text-sm font-normal text-muted-foreground">
                              {" "}
                              /{" "}
                              {plan.validityType === "date" && plan.validUntil
                                ? `until ${new Date(
                                    plan.validUntil,
                                  ).toLocaleDateString(undefined, {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                    timeZone: "UTC",
                                  })}`
                                : `${plan.validityInDays}d`}
                            </span>
                          </div>
                          {(() => {
                            const cfg = plan.modules?.feedback;
                            if (!cfg?.enabled) return null;
                            const labels = [
                              ["visitor", "Visitors"],
                              ["exhibitor", "Exhibitors"],
                              ["speaker", "Speakers"],
                              ["roundTable", "Round Tables"],
                            ]
                              .filter(
                                ([k]) =>
                                  !!cfg.audiences?.[k as keyof typeof cfg.audiences],
                              )
                              .map(([, l]) => l);
                            return labels.length > 0 ? (
                              <div className="text-xs text-muted-foreground mt-1">
                                <span className="font-medium">Feedback:</span>{" "}
                                {labels.join(", ")}
                              </div>
                            ) : null;
                          })()}
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {plan.features?.length > 0 && (
                            <ul className="text-sm space-y-1">
                              {plan.features
                                .slice(0, 6)
                                .map((f: string, i: number) => (
                                  <li key={i} className="flex items-start">
                                    <CheckCircle2 className="h-3 w-3 text-green-600 dark:text-green-400 mr-1 mt-1 shrink-0" />
                                    <span className="text-xs">{f}</span>
                                  </li>
                                ))}
                              {plan.features.length > 6 && (
                                <li className="text-xs text-muted-foreground">
                                  +{plan.features.length - 6} more
                                </li>
                              )}
                            </ul>
                          )}
                          <Button
                            className="w-full"
                            disabled={isCurrent || switchingPlanId === plan._id}
                            onClick={() => switchToPlan(plan)}
                          >
                            {isCurrent
                              ? "Current Plan"
                              : switchingPlanId === plan._id
                                ? "Switching..."
                                : effectivePrice(plan) > 0
                                  ? "Subscribe & Pay"
                                  : "Switch to this Plan"}
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="operator">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus2 className="w-5 h-5" />
                Operator Settings
              </CardTitle>
              <CardDescription>{t("Create and manage your shop operators here")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">
                  Operators{" "}
                  {operators.length > 0 && (
                    <span className="text-sm font-normal text-muted-foreground ml-1">
                      ({operators.length})
                    </span>
                  )}
                </h3>
                {canOperatorCreate && (
                <Button
                  onClick={() => {
                    setOperatorForm({
                      name: "",
                      operatorCountryCode: countryCode,
                      operatorEmail: "",
                      operatorCompanyEmail: "",
                      operatorLocalNumber: "",
                      accessTabs: [],
                      allowEmails: false,
                      canApproveExpenses: false,
                      referralEnabled: false,
                    });
                    setEditingOperatorIndex(null);
                    setOperatorDialogOpen(true);
                  }}
                >
                  <UserPlus2 className="w-4 h-4 mr-2" />
                  Add Operator
                </Button>
                )}
              </div>

              {!canOperatorList ? (
                <div className="text-center py-10 text-muted-foreground">
                  Operator management isn't included in your current plan.
                </div>
              ) : operators.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  No Operators Found. Add your first operator.
                </div>
              ) : (
                <div className="space-y-3">
                  {operators.map((op, index) => (
                    <Card key={op._id ?? index}>
                      <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold">{op.name}</p>
                          {/* No number → no bare phone icon on the card. */}
                          {!!op.whatsAppNumber?.trim() && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {op.whatsAppNumber}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              // Split stored number back into country code + local.
                              // Operators saved with just name + Gmail have no
                              // number at all; reading .startsWith off undefined
                              // used to throw here, so the Edit dialog never
                              // opened for them. Null-safe now.
                              const stored = (op.whatsAppNumber ?? "").trim();
                              let splitCode = "+91";
                              let splitLocal = stored;
                              if (stored) {
                                for (const c of countries) {
                                  if (stored.startsWith(c.dialCode)) {
                                    splitCode = c.dialCode;
                                    splitLocal = stored.slice(c.dialCode.length);
                                    break;
                                  }
                                }
                              }
                              setOperatorForm({
                                name: op.name,
                                operatorCountryCode: splitCode,
                                // Show only the Google ID name; the "@gmail.com"
                                // suffix is fixed in the input and re-appended
                                // on save.
                                operatorEmail: (op.email ?? "").split("@")[0],
                                operatorCompanyEmail: op.companyEmail ?? "",
                                operatorLocalNumber: splitLocal,
                                accessTabs: op.accessTabs ?? [],
                                allowEmails: op.allowEmails === true,
                                canApproveExpenses:
                                  !!(op as any).canApproveExpenses,
                                referralEnabled: op.referralEnabled === true,
                              });
                              setEditingOperatorIndex(index);
                              setOperatorDialogOpen(true);
                            }}
                          >
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              op._id && handleDeleteOperator(op._id)
                            }
                          >
                            <Trash className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Operator referral code — only shown when the toggle
                          is on for this operator. Every event link they
                          copy / share from the dashboard carries it, and
                          bookings made through it are credited to them in
                          Participants. */}
                      {op.referralEnabled && (
                        <div className="flex items-center justify-between rounded-lg border bg-muted px-3 py-2">
                          <div>
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                              Referral Code
                            </p>
                            <p className="font-mono text-sm font-semibold">
                              {op.referralCode || "—"}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={!op.referralCode}
                              onClick={() =>
                                op.referralCode &&
                                handleCopyReferralCode(op.referralCode)
                              }
                              title="Copy code"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={
                                !op._id || regeneratingOperatorId === op._id
                              }
                              onClick={() =>
                                op._id && handleRegenerateReferralCode(op._id)
                              }
                              title="Regenerate code"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${
                                  regeneratingOperatorId === op._id
                                    ? "animate-spin"
                                    : ""
                                }`}
                              />
                            </Button>
                          </div>
                        </div>
                      )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Add/Edit Operator Dialog */}
          <Dialog
            open={operatorDialogOpen}
            onOpenChange={setOperatorDialogOpen}
          >
            <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0">
              <DialogHeader className="px-6 pt-6 pb-2 shrink-0">
                <DialogTitle>
                  {editingOperatorIndex !== null
                    ? "Edit Operator"
                    : "Add Operator"}
                </DialogTitle>
                <DialogDescription>{t("Operators can manage orders on behalf of your shop.")}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-2 flex-1 overflow-y-auto px-6">
                <div className="space-y-1">
                  <Label>{t("Operator Name *")}</Label>
                  <Input
                    placeholder="e.g. John Doe"
                    value={operatorForm.name}
                    onChange={(e) =>
                      setOperatorForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("WhatsApp Number (optional)")}</Label>
                  <div className="flex items-center space-x-2">
                    <div className="w-32">
                      <Select
                        value={operatorForm.operatorCountryCode}
                        onValueChange={(val) =>
                          setOperatorForm((prev) => ({
                            ...prev,
                            operatorCountryCode: val,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t("Code")} />
                        </SelectTrigger>
                        <SelectContent>
                          {loadingCountries ? (
                            <SelectItem value="loading" disabled>
                              Loading...
                            </SelectItem>
                          ) : (
                            countries
                              .filter(
                                (c) => c.dialCode && c.dialCode.trim() !== "",
                              )
                              .map((c) => (
                                <SelectItem
                                  key={`${c.code}-${c.dialCode}`}
                                  value={c.dialCode}
                                >
                                  {c.name} {c.dialCode}
                                </SelectItem>
                              ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      type="tel"
                      placeholder={t("Enter number")}
                      value={operatorForm.operatorLocalNumber}
                      onChange={(e) =>
                        setOperatorForm((prev) => ({
                          ...prev,
                          operatorLocalNumber: e.target.value.replace(
                            /\D/g,
                            "",
                          ),
                        }))
                      }
                      className="flex-grow"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{t("Operator Email *")}</Label>
                  <div className="flex items-center">
                    <Input
                      placeholder="e.g. johndoe"
                      value={operatorForm.operatorEmail}
                      onChange={(e) =>
                        setOperatorForm((prev) => ({
                          ...prev,
                          // Keep only the Google ID name — strip any "@..."
                          // and whitespace the user may type or paste.
                          operatorEmail: e.target.value
                            .replace(/@.*/, "")
                            .replace(/\s/g, ""),
                        }))
                      }
                      className="rounded-r-none"
                    />
                    <span className="inline-flex items-center h-10 px-3 rounded-r-md border border-l-0 border-input bg-muted text-sm text-muted-foreground whitespace-nowrap">
                      @gmail.com
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Operators sign in with Google — enter only the Gmail ID name.
                  </p>
                </div>
                <div className="space-y-1">
                  <Label>{t("Company Email (optional)")}</Label>
                  <Input
                    type="email"
                    placeholder="e.g. info@yourcompany.com"
                    value={operatorForm.operatorCompanyEmail}
                    onChange={(e) =>
                      setOperatorForm((prev) => ({
                        ...prev,
                        operatorCompanyEmail: e.target.value,
                      }))
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Progress emails are also sent here. You can use a private
                    company address.
                  </p>
                </div>
                <div className="flex items-start justify-between gap-3 rounded-md border p-3">
                  <div className="space-y-0.5">
                    <Label>{t("Allow Emails")}</Label>
                    <p className="text-xs text-muted-foreground">
                      When on, this operator receives notification emails (new
                      vendor requests, payment alerts). Turn off to stop emails
                      to this operator.
                    </p>
                  </div>
                  <Switch
                    checked={operatorForm.allowEmails}
                    onCheckedChange={(checked) =>
                      setOperatorForm((prev) => ({
                        ...prev,
                        allowEmails: checked,
                      }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <Label>{t("Expenses Approval")}</Label>
                    <p className="text-xs text-muted-foreground">
                      When on, this operator can approve or reject expenses the
                      team logs against an event. Off by default.
                    </p>
                  </div>
                  <Switch
                    checked={operatorForm.canApproveExpenses}
                    onCheckedChange={(checked) =>
                      setOperatorForm((prev) => ({
                        ...prev,
                        canApproveExpenses: checked,
                      }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <Label>{t("Operator Referral Code")}</Label>
                    <p className="text-xs text-muted-foreground">
                      When on, every event link this operator copies or
                      shares from the dashboard includes their referral code,
                      and bookings made through that link are credited to
                      them in Participants. Off by default.
                    </p>
                  </div>
                  <Switch
                    checked={operatorForm.referralEnabled}
                    onCheckedChange={(checked) =>
                      setOperatorForm((prev) => ({
                        ...prev,
                        referralEnabled: checked,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Lock className="w-3 h-3" />
                    Tab Access
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Pick which tabs this operator can use. Leave all unchecked
                    for full access.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {/* Order + labels mirror the dashboard sidebar
                        (OrganizerDashboard.navigationItems). Keep in sync if
                        you add or rename a sidebar tab. */}
                    {[
                      { id: "chatbot", label: "Chatbot" },
                      { id: "dashboard", label: "Analytics" },
                      { id: "kiosk", label: "In-Person Booking" },
                      { id: "eventAttendees", label: "Participants" },
                      { id: "platformFees", label: "Platform Fees" },
                      { id: "users", label: "CRM" },
                      { id: "events", label: "Events/Coupons" },
                      { id: "feedback", label: "Feedback" },
                      { id: "membership", label: "Membership" },
                      { id: "support", label: "Support" },
                      { id: "storefront", label: "Eventfront" },
                      // The WhatsApp connection card and the Campaigns tab.
                      // Enforced on the API (TabsGuard), not just hidden here.
                      { id: "whatsapp", label: "WhatsApp" },
                      { id: "settings", label: "Settings" },
                    ].map((t) => {
                      const checked = (operatorForm.accessTabs ?? []).includes(
                        t.id,
                      );
                      return (
                        <label
                          key={t.id}
                          className="flex items-center gap-2 text-sm border rounded-md px-2 py-1.5 cursor-pointer hover:bg-muted/30"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setOperatorForm((prev) => {
                                let next = e.target.checked
                                  ? [...prev.accessTabs, t.id]
                                  : prev.accessTabs.filter((x) => x !== t.id);
                                // Revoking a parent tab also revokes its nested
                                // sub-permission(s).
                                if (t.id === "eventAttendees" && !e.target.checked) {
                                  next = next.filter(
                                    (x) =>
                                      x !== "deleteStalls" && x !== "editStalls",
                                  );
                                }
                                if (t.id === "events" && !e.target.checked) {
                                  next = next.filter((x) => x !== "deleteEvents");
                                }
                                return { ...prev, accessTabs: next };
                              })
                            }
                          />
                          {t.label}
                        </label>
                      );
                    })}
                  </div>

                  {/* Nested permissions under Participants — only shown when
                      the Participants tab itself is granted. */}
                  {(operatorForm.accessTabs ?? []).includes("eventAttendees") && (
                    <div className="mt-3 ml-1 pl-3 border-l-2 border-blue-200 dark:border-blue-500/30 space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Participants — extra permissions
                      </p>
                      <label className="flex items-center gap-2 text-sm border rounded-md px-2 py-1.5 cursor-pointer hover:bg-muted/30">
                        <input
                          type="checkbox"
                          checked={(operatorForm.accessTabs ?? []).includes(
                            "deleteStalls",
                          )}
                          onChange={(e) =>
                            setOperatorForm((prev) => ({
                              ...prev,
                              accessTabs: e.target.checked
                                ? [...prev.accessTabs, "deleteStalls"]
                                : prev.accessTabs.filter(
                                    (x) => x !== "deleteStalls",
                                  ),
                            }))
                          }
                        />
                        Allow deleting exhibitor stalls
                      </label>
                      <label className="flex items-center gap-2 text-sm border rounded-md px-2 py-1.5 cursor-pointer hover:bg-muted/30">
                        <input
                          type="checkbox"
                          checked={(operatorForm.accessTabs ?? []).includes(
                            "editStalls",
                          )}
                          onChange={(e) =>
                            setOperatorForm((prev) => ({
                              ...prev,
                              accessTabs: e.target.checked
                                ? [...prev.accessTabs, "editStalls"]
                                : prev.accessTabs.filter(
                                    (x) => x !== "editStalls",
                                  ),
                            }))
                          }
                        />
                        Allow editing the stall request (spaces &amp; add-ons)
                      </label>
                    </div>
                  )}

                  {/* Nested permissions under Events/Coupons — only shown when
                      the Events tab itself is granted. */}
                  {(operatorForm.accessTabs ?? []).includes("events") && (
                    <div className="mt-3 ml-1 pl-3 border-l-2 border-blue-200 dark:border-blue-500/30 space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Events — extra permissions
                      </p>
                      <label className="flex items-center gap-2 text-sm border rounded-md px-2 py-1.5 cursor-pointer hover:bg-muted/30">
                        <input
                          type="checkbox"
                          checked={(operatorForm.accessTabs ?? []).includes(
                            "deleteEvents",
                          )}
                          onChange={(e) =>
                            setOperatorForm((prev) => ({
                              ...prev,
                              accessTabs: e.target.checked
                                ? [...prev.accessTabs, "deleteEvents"]
                                : prev.accessTabs.filter(
                                    (x) => x !== "deleteEvents",
                                  ),
                            }))
                          }
                        />
                        Allow deleting events
                      </label>
                    </div>
                  )}
                </div>
              </div>
              <div className="px-6 pb-6 pt-3 border-t shrink-0">
                <Button
                  className="w-full"
                  onClick={handleSubmitOperator}
                  disabled={isSavingOperators}
                >
                  {isSavingOperators
                    ? "Saving..."
                    : editingOperatorIndex !== null
                      ? "Update Operator"
                      : "Add Operator"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="branding">
          <BlurWrapper>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="w-5 h-5" />
                  Store Branding
                </CardTitle>
                <CardDescription>{t("Customize your store's appearance and colors")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label>{t("Primary Color")}</Label>
                    <Input
                      type="color"
                      value={branding.primaryColor}
                      onChange={(e) =>
                        setBranding((prev) => ({
                          ...prev,
                          primaryColor: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label>{t("Secondary Color")}</Label>
                    <Input
                      type="color"
                      value={branding.secondaryColor}
                      onChange={(e) =>
                        setBranding((prev) => ({
                          ...prev,
                          secondaryColor: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </BlurWrapper>
        </TabsContent>

        <TabsContent value="products">
          <BlurWrapper>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="w-5 h-5" />
                  Product Settings
                </CardTitle>
                <CardDescription>{t("Configure product management options")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label>{t("Default Currency")}</Label>
                    <Select
                      value={productSettings.defaultCurrency}
                      onValueChange={(value) =>
                        setProductSettings((prev) => ({
                          ...prev,
                          defaultCurrency: value,
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="EUR">EUR (€)</SelectItem>
                        <SelectItem value="GBP">GBP (£)</SelectItem>
                        <SelectItem value="INR">INR ($)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>{t("Tax Rate (%)")}</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={productSettings.taxRate}
                      onChange={(e) =>
                        setProductSettings((prev) => ({
                          ...prev,
                          taxRate: parseFloat(e.target.value) || 0,
                        }))
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </BlurWrapper>
        </TabsContent>

        <TabsContent value="membership" className="space-y-4">
          {/* Plan-tier CRUD only — verification queue + active members
              roster live in the top-level Membership sidebar tab. */}
          <MembershipPanel view="settings" />
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          {/* STATIC QR TOGGLE */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted transition bg-background">
            <div className="flex items-center gap-3">
              <QrCode className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <Label className="font-semibold text-foreground">{t("Static QR Code")}</Label>
                <p className="text-xs text-muted-foreground">
                  Upload a UPI/PayNow QR for offline scan payments
                </p>
              </div>
            </div>
            <Switch
              checked={paymentMethods.staticQR}
              onCheckedChange={(checked) =>
                setPaymentMethods((prev) => ({
                  ...prev,
                  staticQR: checked,
                  // dynamicQR: checked ? false : prev.dynamicQR,
                }))
              }
            />
          </div>

          {/* STATIC QR SECTION - APPEARS RIGHT BELOW TOGGLE */}
          {paymentMethods.staticQR && (
            <Card className="border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 animate-in slide-in-from-top">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
                  <QrCode className="w-5 h-5" />
                  Upload Static QR
                </CardTitle>
                <CardDescription>{t("PNG or JPG format, recommended 512\u00d7512px")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col md:flex-row gap-6 items-start">
                  {/* QR PREVIEW */}
                  <div className="w-48 h-48 rounded-lg border-2 border-blue-300 dark:border-blue-500/40 flex items-center justify-center overflow-hidden bg-background flex-shrink-0">
                    {paymentQrPreview ? (
                      <img
                        src={paymentQrPreview}
                        alt="Payment QR preview"
                        className="w-full h-full object-contain"
                      />
                    ) : shopProfile?.paymentURL ? (
                      <img
                        src={apiURL + shopProfile.paymentURL}
                        alt="Payment QR"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center">
                        <Upload className="w-8 h-8 text-blue-300 mx-auto mb-2" />
                        <span className="text-xs text-muted-foreground">
                          No QR uploaded
                        </span>
                      </div>
                    )}
                  </div>

                  {/* UPLOAD SECTION */}
                  <div className="flex-1 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="staticQrUpload" className="font-semibold">{t("Choose QR Image")}</Label>
                      <Input
                        id="staticQrUpload"
                        type="file"
                        accept="image/*"
                        onChange={onPaymentQrChange}
                        className="cursor-pointer"
                      />
                      <p className="text-xs text-muted-foreground">
                        Max 5MB. PNG or JPG recommended.
                      </p>
                    </div>

                    {shopProfile?.paymentURL && (
                      <div className="space-y-2 p-3 bg-background rounded-lg border border-blue-200 dark:border-blue-500/30">
                        <p className="text-xs font-semibold text-foreground">
                          Public URL (Read-only)
                        </p>
                        <Input
                          value={`${apiURL}${shopProfile.paymentURL}`}
                          readOnly
                          className="text-xs font-mono"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              `${apiURL}${shopProfile.paymentURL}`,
                            );
                            toast({ duration: 5000, title: "✅ URL copied" });
                          }}
                        >
                          Copy URL
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* DYNAMIC QR TOGGLE */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted transition bg-background">
            <div className="flex items-center gap-3">
              <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div>
                <Label className="font-semibold text-foreground">{t("Dynamic QR Code")}</Label>
                <p className="text-xs text-muted-foreground">
                  Auto-generate QR with exact amount at checkout
                </p>
              </div>
            </div>
            <Switch
              checked={shopProfile.dynamicQR}
              onCheckedChange={(checked) =>
                setOrganizerProfile((prev) => ({
                  ...prev,
                  dynamicQR: checked,
                  // staticQR: checked ? false : prev.staticQR,
                }))
              }
            />
          </div>

          {/* DYNAMIC QR SECTION - APPEARS RIGHT BELOW TOGGLE */}
          {shopProfile.dynamicQR && (
            <Card className="border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 animate-in slide-in-from-top">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                  <Zap className="w-5 h-5" />
                  Dynamic QR Configuration
                </CardTitle>
                <CardDescription>
                  QR codes auto-generate at checkout with exact order amount. To
                  get started just upload the PaymentQR image at the Static QR
                  Code Section
                </CardDescription>
                <CardDescription>
                  <p className="text-amber-900 dark:text-amber-200 font-semibold">
                    Please Check Your Store Order a Small Product and Verify the
                    Dynamic QR code *.
                  </p>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* HOW IT WORKS */}
                <div className="bg-background border border-amber-200 dark:border-amber-500/30 rounded-lg p-4">
                  <div className="flex gap-3">
                    <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-900 dark:text-amber-200 space-y-2">
                      <p className="font-semibold">How Dynamic QR works:</p>
                      <ul className="list-disc list-inside text-xs space-y-1">
                        <li>
                          When customer checks out, unique QR generates with
                          exact amount
                        </li>
                        <li>
                          Customer scans to pay precise amount (no manual entry)
                        </li>
                        <li>Works with UPI (Google Pay, PhonePe, Paytm)</li>
                        {/* <li>Also works with PayNow (Singapore)</li> */}
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* CARD PAYMENTS TOGGLE */}
          {/* <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted transition bg-background">
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <div>
                <Label className="font-semibold text-foreground">{t("Card Payments")}</Label>
                <p className="text-xs text-muted-foreground">
                  Accept Visa, Mastercard, Amex via Stripe
                </p>
              </div>
            </div>
            <Switch
              checked={paymentMethods.razorpayCards}
              onCheckedChange={(checked) =>
                setPaymentMethods((prev) => ({
                  ...prev,
                  razorpayCards: checked,
                }))
              }
            />
          </div> */}

          {/* CARD PAYMENTS SECTION - APPEARS RIGHT BELOW TOGGLE */}
          {/* 🔘 RAZORPAY CARD PAYMENTS TOGGLE */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted transition bg-background">
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <Label className="font-semibold text-foreground">{t("Credit Cards Payments")}</Label>
                <p className="text-xs text-muted-foreground">
                  Accept cards, UPI, netbanking via Razorpay
                </p>
              </div>
            </div>
            <Switch
              checked={paymentMethods.razorpayCards}
              onCheckedChange={(checked) =>
                setPaymentMethods((prev) => ({
                  ...prev,
                  razorpayCards: checked,
                }))
              }
            />
          </div>

          {/* 🔧 RAZORPAY SETUP SECTION - INLINE BELOW TOGGLE */}
          {paymentMethods.razorpayCards && (
            <Card className="border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 animate-in slide-in-from-top">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200">
                  <CreditCard className="w-5 h-5" />
                  Razorpay Payment Setup
                </CardTitle>
                <CardDescription>
                  Configure Razorpay to accept cards, UPI and netbanking from
                  your customers
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* CONNECTION STATUS */}
                {razorpaySettings?.isConnected ? (
                  <div className="bg-background border border-indigo-200 dark:border-indigo-500/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                          ✅ Razorpay Account Connected
                        </p>
                        <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">
                          Account ID: {razorpaySettings.razorpayAccountId}
                        </p>
                        <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-2">
                          Your shop can now accept card, UPI and netbanking
                          payments.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-background border border-indigo-200 dark:border-indigo-500/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                          Setup Card Payments for this shop
                        </p>
                        <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1 mb-4">
                          Enter your business and bank details below. Your
                          Razorpay account will be created and submitted for KYC
                          review.
                        </p>

                        {/* RAZORPAY SETUP FORM */}
                        <div className="space-y-3 p-3 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 rounded">
                          {/* BUSINESS INFO */}
                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpBusinessName"
                              className="text-xs font-semibold"
                            >{t("Business Name")}</Label>
                            <Input
                              id="rzpBusinessName"
                              placeholder={t("Registered business name")}
                              value={razorpaySettings.businessName || ""}
                              onChange={(e) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  businessName: e.target.value,
                                }))
                              }
                              className="text-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpBusinessType"
                              className="text-xs font-semibold"
                            >{t("Business Type")}</Label>
                            <Select
                              value={razorpaySettings.businessType || "sole"}
                              onValueChange={(value) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  businessType: value,
                                }))
                              }
                            >
                              <SelectTrigger
                                id="rzpBusinessType"
                                className="text-sm"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="proprietorship">
                                  Sole Proprietor
                                </SelectItem>
                                <SelectItem value="partnership">
                                  Partnership
                                </SelectItem>
                                <SelectItem value="private_limited">
                                  Private Limited
                                </SelectItem>
                                <SelectItem value="llp">LLP</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          {/* COUNTRY-SPECIFIC KYC */}
                          {shopProfile?.country === "IN" ? (
                            <>
                              <div className="space-y-1">
                                <Label
                                  htmlFor="rzpPan"
                                  className="text-xs font-semibold"
                                >{t("PAN Number")}</Label>
                                <Input
                                  id="rzpPan"
                                  placeholder={t("AAABP5055K")}
                                  value={razorpaySettings.panNumber || ""}
                                  onChange={(e) =>
                                    setRazorpaySettings((prev) => ({
                                      ...prev,
                                      panNumber: e.target.value
                                        .toUpperCase()
                                        .replace(/[^A-Z0-9]/g, ""),
                                    }))
                                  }
                                  maxLength={10}
                                  className="text-sm font-mono uppercase"
                                />
                                <p className="text-xs text-muted-foreground">
                                  10 characters: 5 letters, 4 numbers, 1 letter
                                </p>
                              </div>

                              <div className="space-y-1">
                                <Label
                                  htmlFor="rzpGst"
                                  className="text-xs font-semibold"
                                >{t("GST Number (Optional)")}</Label>
                                <Input
                                  id="rzpGst"
                                  placeholder="27AAPFU0055F1Z5"
                                  value={razorpaySettings.gstNumber || ""}
                                  onChange={(e) =>
                                    setRazorpaySettings((prev) => ({
                                      ...prev,
                                      gstNumber: e.target.value
                                        .toUpperCase()
                                        .replace(/[^A-Z0-9]/g, ""),
                                    }))
                                  }
                                  maxLength={15}
                                  className="text-sm font-mono uppercase"
                                />
                              </div>
                            </>
                          ) : (
                            <div className="space-y-1">
                              <Label
                                htmlFor="rzpUen"
                                className="text-xs font-semibold"
                              >{t("UEN Number")}</Label>
                              <Input
                                id="rzpUen"
                                placeholder="123456789A"
                                value={razorpaySettings.uenNumber || ""}
                                onChange={(e) =>
                                  setRazorpaySettings((prev) => ({
                                    ...prev,
                                    uenNumber: e.target.value
                                      .toUpperCase()
                                      .replace(/[^A-Z0-9]/g, ""),
                                  }))
                                }
                                maxLength={10}
                                className="text-sm font-mono uppercase"
                              />
                              <p className="text-xs text-muted-foreground">
                                9–10 characters: UEN
                              </p>
                            </div>
                          )}

                          {/* CONTACT */}
                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpEmail"
                              className="text-xs font-semibold"
                            >{t("Business Email")}</Label>
                            <Input
                              id="rzpEmail"
                              type="email"
                              placeholder="billing@yourbusiness.com"
                              value={razorpaySettings.businessEmail || ""}
                              onChange={(e) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  businessEmail: e.target.value,
                                }))
                              }
                              className="text-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpPhone"
                              className="text-xs font-semibold"
                            >{t("Business Phone")}</Label>
                            <PhoneField
                              id="rzpPhone"
                              format="e164"
                              placeholder="+91 98xxxxxx"
                              value={razorpaySettings.businessPhone || ""}
                              onChange={(val) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  businessPhone: val,
                                }))
                              }
                            />
                          </div>

                          {/* BANK DETAILS */}
                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpAccountHolder"
                              className="text-xs font-semibold"
                            >{t("Account Holder Name")}</Label>
                            <Input
                              id="rzpAccountHolder"
                              placeholder={t("Name on bank account")}
                              value={razorpaySettings.accountHolderName || ""}
                              onChange={(e) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  accountHolderName: e.target.value,
                                }))
                              }
                              className="text-sm"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpBankName"
                              className="text-xs font-semibold"
                            >{t("Bank Name")}</Label>
                            <Select
                              value={razorpaySettings.bankName || ""}
                              onValueChange={(value) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  bankName: value,
                                }))
                              }
                            >
                              <SelectTrigger
                                id="rzpBankName"
                                className="text-sm"
                              >
                                <SelectValue placeholder={t("Select bank")} />
                              </SelectTrigger>
                              <SelectContent>
                                {shopProfile?.country === "IN" ? (
                                  <>
                                    <SelectItem value="HDFC">
                                      HDFC Bank
                                    </SelectItem>
                                    <SelectItem value="ICICI">
                                      ICICI Bank
                                    </SelectItem>
                                    <SelectItem value="SBI">
                                      State Bank of India
                                    </SelectItem>
                                    <SelectItem value="AXIS">
                                      Axis Bank
                                    </SelectItem>
                                    <SelectItem value="KOTAK">
                                      Kotak Mahindra
                                    </SelectItem>
                                  </>
                                ) : (
                                  <>
                                    <SelectItem value="DBS">
                                      DBS Bank
                                    </SelectItem>
                                    <SelectItem value="OCBC">
                                      OCBC Bank
                                    </SelectItem>
                                    <SelectItem value="UOB">
                                      UOB Bank
                                    </SelectItem>
                                  </>
                                )}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpAccountNumber"
                              className="text-xs font-semibold"
                            >{t("Account Number")}</Label>
                            <Input
                              id="rzpAccountNumber"
                              type="password"
                              placeholder={t("Your bank account number")}
                              value={razorpaySettings.bankAccountNumber || ""}
                              onChange={(e) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  bankAccountNumber: e.target.value,
                                }))
                              }
                              className="text-sm font-mono"
                            />
                            <p className="text-xs text-muted-foreground">
                              Encrypted and never shared
                            </p>
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor="rzpIfsc"
                              className="text-xs font-semibold"
                            >
                              {shopProfile?.country === "IN"
                                ? "IFSC Code"
                                : "Swift Code"}
                            </Label>
                            <Input
                              id="rzpIfsc"
                              placeholder={
                                shopProfile?.country === "IN"
                                  ? "HDFC0001234"
                                  : "DBSASGSG"
                              }
                              value={razorpaySettings.ifscCode || ""}
                              onChange={(e) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  ifscCode: e.target.value
                                    .toUpperCase()
                                    .replace(/[^A-Z0-9]/g, ""),
                                }))
                              }
                              maxLength={11}
                              className="text-sm font-mono uppercase"
                            />
                          </div>

                          {/* CONSENT */}
                          <div className="flex items-start gap-2 mt-2">
                            <input
                              id="rzpConsent"
                              type="checkbox"
                              checked={razorpaySettings.consent || false}
                              onChange={(e) =>
                                setRazorpaySettings((prev) => ({
                                  ...prev,
                                  consent: e.target.checked,
                                }))
                              }
                              className="mt-0.5"
                            />
                            <label
                              htmlFor="rzpConsent"
                              className="text-[11px] text-muted-foreground"
                            >
                              I agree to Razorpay’s Terms & Conditions and
                              authorize EventSH to submit my KYC and bank
                              details to Razorpay for payment gateway setup.
                            </label>
                          </div>

                          {/* CONNECT BUTTON */}
                          <Button
                            // onClick={handleConnectRazorpay}
                            disabled={
                              isConnectingRazorpay ||
                              !razorpaySettings.businessName ||
                              !razorpaySettings.accountHolderName ||
                              !razorpaySettings.bankAccountNumber ||
                              !razorpaySettings.ifscCode ||
                              !razorpaySettings.businessEmail ||
                              !razorpaySettings.businessPhone ||
                              (shopProfile?.country === "IN"
                                ? !razorpaySettings.panNumber
                                : !razorpaySettings.uenNumber) ||
                              !razorpaySettings.consent
                            }
                            className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700"
                          >
                            {isConnectingRazorpay ? (
                              <>
                                <Loader className="w-4 h-4 animate-spin mr-2" />
                                Submitting details to Verify...
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-4 h-4 mr-2" />
                                Setup Card Payments
                              </>
                            )}
                          </Button>

                          <p className="text-xs text-muted-foreground text-center mt-1">
                            Your details are encrypted and sent securely to
                            Razorpay. Activation usually takes 1–3 business
                            days.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* OPTIONAL SETTINGS AFTER CONNECT (similar to Stripe card settings) */}
                {razorpaySettings?.isConnected && (
                  <div className="space-y-4 p-4 bg-background border border-indigo-200 dark:border-indigo-500/30 rounded-lg">
                    <h4 className="font-semibold text-foreground">{t("Payment Options")}</h4>

                    <div className="space-y-2">
                      <Label className="text-sm font-semibold">{t("Enable payment methods")}</Label>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={razorpaySettings.enableCards ?? true}
                            onChange={(e) =>
                              setRazorpaySettings((prev) => ({
                                ...prev,
                                enableCards: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded"
                          />
                          Cards (Visa, Mastercard, RuPay, Amex)
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={razorpaySettings.enableUpi ?? true}
                            onChange={(e) =>
                              setRazorpaySettings((prev) => ({
                                ...prev,
                                enableUpi: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded"
                          />
                          UPI
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={razorpaySettings.enableNetbanking ?? true}
                            onChange={(e) =>
                              setRazorpaySettings((prev) => ({
                                ...prev,
                                enableNetbanking: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded"
                          />
                          Netbanking
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={razorpaySettings.enableWallets ?? false}
                            onChange={(e) =>
                              setRazorpaySettings((prev) => ({
                                ...prev,
                                enableWallets: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded"
                          />
                          Wallets
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* 💾 SAVE BUTTON - BOTTOM */}
          {/* <Button
            onClick={handleSavePaymentSettings}
            disabled={
              isLoading ||
              (!paymentMethods.staticQR &&
                !paymentMethods.dynamicQR &&
                !paymentMethods.cardPayments)
            }
            className="w-full bg-blue-600 hover:bg-blue-700 font-semibold text-base"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader className="w-4 h-4 animate-spin mr-2" />
                Saving Payment Settings...
              </>
            ) : (
              "Save All Payment Methods"
            )}
          </Button> */}

          {/* Bank Transfer Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5" />
                    Bank Transfer
                  </CardTitle>
                  <CardDescription>{t("Accept bank transfers for international payments")}</CardDescription>
                </div>
                <Switch
                  checked={shopProfile.bankTransferEnabled}
                  onCheckedChange={(val) =>
                    setOrganizerProfile({
                      ...shopProfile,
                      bankTransferEnabled: val,
                    })
                  }
                />
              </div>
            </CardHeader>

            {shopProfile.bankTransferEnabled && (
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("Account Holder Name *")}</Label>
                    <Input
                      value={shopProfile.accountHolderName}
                      onChange={(e) =>
                        setOrganizerProfile({
                          ...shopProfile,
                          accountHolderName: e.target.value,
                        })
                      }
                      placeholder={t("Full name as on bank account")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("Bank Name *")}</Label>
                    <Input
                      value={shopProfile.bankName}
                      onChange={(e) =>
                        setOrganizerProfile({
                          ...shopProfile,
                          bankName: e.target.value,
                        })
                      }
                      placeholder="e.g. HDFC Bank, DBS Bank"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("Account Number *")}</Label>
                    <Input
                      value={shopProfile.bankAccountNumber}
                      onChange={(e) =>
                        setOrganizerProfile({
                          ...shopProfile,
                          bankAccountNumber: e.target.value,
                        })
                      }
                      placeholder={t("Bank account number")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("Branch")}</Label>
                    <Input
                      value={shopProfile.bankBranch}
                      onChange={(e) =>
                        setOrganizerProfile({
                          ...shopProfile,
                          bankBranch: e.target.value,
                        })
                      }
                      placeholder={t("Branch name")}
                    />
                  </div>
                </div>

                {/* Country-specific fields */}
                {selectedCountry === "IN" ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t("IFSC Code *")}</Label>
                      <Input
                        value={shopProfile.bankIfscCode}
                        onChange={(e) =>
                          setOrganizerProfile({
                            ...shopProfile,
                            bankIfscCode: e.target.value.toUpperCase(),
                          })
                        }
                        placeholder="e.g. HDFC0001234"
                        maxLength={11}
                      />
                      <p className="text-xs text-muted-foreground">
                        11-character Indian Financial System Code
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>{t("Account Type *")}</Label>
                      <select
                        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={shopProfile.bankAccountType}
                        onChange={(e) =>
                          setOrganizerProfile({
                            ...shopProfile,
                            bankAccountType: e.target.value,
                          })
                        }
                      >
                        <option value="">Select Type</option>
                        <option value="Savings">Savings</option>
                        <option value="Current">Current</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{t("SWIFT / BIC Code *")}</Label>
                        <Input
                          value={shopProfile.bankSwiftCode}
                          onChange={(e) =>
                            setOrganizerProfile({
                              ...shopProfile,
                              bankSwiftCode: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="e.g. DBSSSGSG"
                          maxLength={11}
                        />
                        <p className="text-xs text-muted-foreground">
                          8 or 11 character SWIFT code
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label>{t("Bank Code + Branch Code")}</Label>
                        <Input
                          value={shopProfile.bankBranchCode}
                          onChange={(e) =>
                            setOrganizerProfile({
                              ...shopProfile,
                              bankBranchCode: e.target.value,
                            })
                          }
                          placeholder="e.g. 7171-003"
                        />
                        <p className="text-xs text-muted-foreground">
                          Bank code (4 digits) - Branch code (3 digits)
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{t("PayNow ID (UEN / Mobile / NRIC)")}</Label>
                      <Input
                        value={shopProfile.payNowId}
                        onChange={(e) =>
                          setOrganizerProfile({
                            ...shopProfile,
                            payNowId: e.target.value,
                          })
                        }
                        placeholder="e.g. 202012345K or +65 9123 4567"
                      />
                      <p className="text-xs text-muted-foreground">
                        PayNow registered UEN, mobile number, or NRIC for
                        instant transfers
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="combox" className="space-y-4">
          <ComboxConnector />
        </TabsContent>

        <TabsContent value="shipping">
          <BlurWrapper>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Truck className="w-5 h-5" />
                  Shipping Settings
                </CardTitle>
                <CardDescription>{t("Configure shipping options and rates")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label>{t("Free Shipping Threshold")}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={shippingSettings.freeShippingThreshold}
                      onChange={(e) =>
                        setShippingSettings((prev) => ({
                          ...prev,
                          freeShippingThreshold:
                            parseFloat(e.target.value) || 0,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label>{t("Default Shipping Cost")}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={shippingSettings.defaultShippingCost}
                      onChange={(e) =>
                        setShippingSettings((prev) => ({
                          ...prev,
                          defaultShippingCost: parseFloat(e.target.value) || 0,
                        }))
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </BlurWrapper>
        </TabsContent>

        <TabsContent value="receipts">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ReceiptTextIcon className="w-5 h-5" />
                Receipt Settings
              </CardTitle>
              <CardDescription>{t("Customize your order receipt appearance and details")}</CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* RECEIPT TYPE */}
              <div className="space-y-4 border-t pt-4">
                <div>
                  <Label className="text-sm font-medium">{t("Receipt Type")}</Label>
                  <p className="text-xs text-muted-foreground">
                    Choose receipt paper size for printing
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {/* 58MM */}
                  <label
                    className={`flex items-center justify-between rounded-lg border p-3 cursor-pointer transition
      ${
        shopProfile.receiptType === "58MM"
          ? "border-blue-600 bg-blue-50 dark:bg-blue-500/10"
          : "border-border hover:bg-muted"
      }`}
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">58 mm</span>
                      <span className="text-xs text-muted-foreground">
                        Thermal receipt printer
                      </span>
                    </div>

                    <input
                      type="radio"
                      name="receiptType"
                      className="accent-blue-600"
                      checked={shopProfile.receiptType === "58MM"}
                      onChange={() =>
                        setOrganizerProfile((prev) => ({
                          ...prev,
                          receiptType: "58MM",
                        }))
                      }
                    />
                  </label>

                  {/* A4 */}
                  <label
                    className={`flex items-center justify-between rounded-lg border p-3 cursor-pointer transition
      ${
        shopProfile.receiptType === "A4"
          ? "border-blue-600 bg-blue-50 dark:bg-blue-500/10"
          : "border-border hover:bg-muted"
      }`}
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">A4</span>
                      <span className="text-xs text-muted-foreground">
                        Full page printer
                      </span>
                    </div>

                    <input
                      type="radio"
                      name="receiptType"
                      className="accent-blue-600"
                      checked={shopProfile.receiptType === "A4"}
                      onChange={() =>
                        setOrganizerProfile((prev) => ({
                          ...prev,
                          receiptType: "A4",
                        }))
                      }
                    />
                  </label>
                </div>
              </div>

              {/* QR CODE SETTINGS */}
              <div className="space-y-4 border-t pt-4">
                {/* WhatsApp QR */}
                <div className="space-y-4">
                  {/* TOGGLE */}
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">{t("Print Contact QR")}</Label>
                      <p className="text-xs text-muted-foreground">
                        Prints WhatsApp QR on receipt
                      </p>
                    </div>

                    <Switch
                      checked={shopProfile.whatsAppQR}
                      onCheckedChange={(checked) =>
                        setOrganizerProfile((prev) => ({
                          ...prev,
                          whatsAppQR: checked,
                          // Auto-select default number when enabled
                          whatsAppQRNumber: checked
                            ? prev.whatsAppNumber || prev.phone
                            : "",
                        }))
                      }
                    />
                  </div>

                  {/* NUMBER SELECTION */}
                  {shopProfile.whatsAppQR && (
                    <div className="pl-4 space-y-3">
                      <Label className="text-xs text-muted-foreground">{t("Select WhatsApp number to print on receipt")}</Label>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {/* WhatsApp Number */}
                        {shopProfile.whatsAppNumber && (
                          <label
                            className={`flex items-center justify-between rounded-lg border p-3 cursor-pointer transition
            ${
              shopProfile.whatsAppQRNumber === shopProfile.whatsAppNumber
                ? "border-blue-600 bg-blue-50 dark:bg-blue-500/10"
                : "border-border hover:bg-muted"
            }`}
                          >
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">
                                WhatsApp
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {shopProfile.whatsAppNumber}
                              </span>
                            </div>

                            <input
                              type="radio"
                              name="whatsappQRNumber"
                              className="accent-blue-600"
                              checked={
                                shopProfile.whatsAppQRNumber ===
                                shopProfile.whatsAppNumber
                              }
                              onChange={() =>
                                setOrganizerProfile((prev) => ({
                                  ...prev,
                                  whatsAppQRNumber: prev.whatsAppNumber,
                                }))
                              }
                            />
                          </label>
                        )}

                        {/* Phone Number */}
                        {shopProfile.phone && (
                          <label
                            className={`flex items-center justify-between rounded-lg border p-3 cursor-pointer transition
            ${
              shopProfile.whatsAppQRNumber === shopProfile.phone
                ? "border-blue-600 bg-blue-50 dark:bg-blue-500/10"
                : "border-border hover:bg-muted"
            }`}
                          >
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">Phone</span>
                              <span className="text-xs text-muted-foreground">
                                {shopProfile.phone}
                              </span>
                            </div>

                            <input
                              type="radio"
                              name="whatsappQRNumber"
                              className="accent-blue-600"
                              checked={
                                shopProfile.whatsAppQRNumber ===
                                shopProfile.phone
                              }
                              onChange={() =>
                                setOrganizerProfile((prev) => ({
                                  ...prev,
                                  whatsAppQRNumber: prev.phone,
                                }))
                              }
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Instagram QR */}
                <div className="flex items-center justify-between mt-4">
                  <div>
                    <Label className="text-sm font-medium">{t("Print Instagram QR")}</Label>
                    <p className="text-xs text-muted-foreground">
                      Prints Instagram QR on receipt
                    </p>
                  </div>
                  <Switch
                    checked={shopProfile.instagramQR}
                    onCheckedChange={(checked) =>
                      setOrganizerProfile((prev) => ({
                        ...prev,
                        instagramQR: checked,
                      }))
                    }
                  />
                </div>

                {shopProfile.instagramQR && (
                  <div className="pl-4 space-y-1">
                    <Label htmlFor="instagramHandle" className="text-xs">{t("Instagram Handle")}</Label>
                    <Input
                      id="instagramHandle"
                      placeholder="https://instagram.com/yourhandle"
                      value={shopProfile.instagramHandle}
                      onChange={(e) =>
                        setOrganizerProfile((prev) => ({
                          ...prev,
                          instagramHandle: e.target.value.replace("@", ""),
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notification Settings
              </CardTitle>
              <CardDescription>{t("Choose which notifications you want to receive")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {Object.entries(notifications).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>
                        {key
                          .replace(/([A-Z])/g, " $1")
                          .replace(/^./, (str) => str.toUpperCase())}
                      </Label>
                    </div>
                    <Switch
                      checked={value}
                      onCheckedChange={(checked) =>
                        setNotifications((prev) => ({
                          ...prev,
                          [key]: checked,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent> */}
      </Tabs>

      <SubscriptionCheckoutDialog
        open={!!checkoutPlan}
        onClose={() => setCheckoutPlan(null)}
        planId={checkoutPlan?._id || null}
        planName={checkoutPlan?.planName || ""}
        onSubmitted={() => {
          // After organizer clicks "I have paid", close the change-plan
          // picker and refresh the subscription banner so they see the
          // "awaiting confirmation" state on next admin review.
          setChangePlanOpen(false);
          loadSubscription();
        }}
      />
    </div>
  );
}
