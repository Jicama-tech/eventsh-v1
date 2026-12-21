import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { JwtService } from "@nestjs/jwt";
import * as fs from "fs";
import * as path from "path";
import { OAuth2Client } from "google-auth-library";
import { Event, EventDocument } from "./schemas/event.schema";
import { CreateEventDto } from "./dto/createEvent.dto";
import { UpdateEventDto } from "./dto/updateEvent.dto";
import { TemplatesService } from "../templates/templates.service";
import { OtpService } from "../otp/otp.service";

// Lowercases, trims, and collapses anything that isn't a-z/0-9 into single
// hyphens (no leading/trailing ones) — the DTO's @Matches already rejects
// bad input client-side, but this is the actual stored-value guarantee.
// Empty in, empty out (no slug provided/left over after stripping).
import { sanitizeCustomFormFields } from "./custom-form-fields.util";

function normalizeSlug(input: string): string {
  return (input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

@Injectable()
export class EventsService {
  constructor(
    @InjectModel(Event.name) private eventModel: Model<EventDocument>,
    private readonly templatesService: TemplatesService,
    private readonly otpService: OtpService,
    private readonly jwtService: JwtService,
  ) {}

  // Email-OTP gate for volunteer sign-in on the scanner page. Two steps:
  //   1) sendVolunteerOtp: refuse early if the email isn't on the event's
  //      volunteer list, so we don't email random people OTP codes.
  //   2) verifyVolunteerOtp: confirm the OTP, then re-check the allow-list
  //      (the list could have changed between send and verify).
  // Uses the existing OtpService email channel under role="volunteer" to
  // namespace away from other email-OTP flows.
  async sendVolunteerOtp(eventId: string, email: string) {
    if (!email) {
      throw new BadRequestException("Email is required");
    }
    const event: any = await this.eventModel.findById(eventId).lean();
    if (!event) {
      throw new NotFoundException("Event not found");
    }
    const normalized = email.trim().toLowerCase();
    const isVolunteer = (event.volunteers || []).some(
      (v: any) => (v.email || "").toLowerCase() === normalized,
    );
    if (!isVolunteer) {
      throw new ForbiddenException(
        "This email isn't on the volunteer list for this event.",
      );
    }
    await this.otpService.sendOtp(normalized, "volunteer");
    return { message: "OTP sent to your email" };
  }

  async verifyVolunteerOtp(eventId: string, email: string, otp: string) {
    if (!email || !otp) {
      throw new BadRequestException("Email and OTP are required");
    }
    const normalized = email.trim().toLowerCase();
    await this.otpService.verifyOtp(normalized, "volunteer", otp);
    const event: any = await this.eventModel.findById(eventId).lean();
    if (!event) {
      throw new NotFoundException("Event not found");
    }
    const volunteer = (event.volunteers || []).find(
      (v: any) => (v.email || "").toLowerCase() === normalized,
    );
    if (!volunteer) {
      throw new ForbiddenException(
        "This email isn't on the volunteer list for this event.",
      );
    }
    return {
      volunteer: {
        name: volunteer.name,
        email: volunteer.email,
        phoneNumber: volunteer.phoneNumber,
      },
    };
  }

  // Google-Auth gate for volunteer sign-in. The volunteer signs in with Google
  // on the scanner page; we verify the id_token Google issued, then confirm the
  // verified Gmail is on this event's volunteer allow-list. Only whitelisted
  // Gmail IDs (the ones the organizer added) can get in — no password, no OTP.
  async verifyVolunteerGoogle(eventId: string, credential: string) {
    if (!credential) {
      throw new BadRequestException("Google credential is required");
    }
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new BadRequestException(
        "Google sign-in is not configured on the server",
      );
    }

    // Verify the id_token's signature + audience against our own client id
    // (same pattern as /auth/google-token-exchange).
    let email = "";
    let emailVerified = false;
    let googleName = "";
    try {
      const oauth2 = new OAuth2Client(clientId);
      const ticket = await oauth2.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      const p: any = ticket.getPayload() || {};
      email = (p.email || "").trim();
      emailVerified = !!p.email_verified;
      googleName = p.name || "";
    } catch {
      throw new UnauthorizedException(
        "Google rejected the sign-in. Please try again.",
      );
    }

    if (!email || !emailVerified) {
      throw new UnauthorizedException(
        "Your Google account email could not be verified.",
      );
    }

    const normalized = email.toLowerCase();
    const event: any = await this.eventModel.findById(eventId).lean();
    if (!event) {
      throw new NotFoundException("Event not found");
    }
    const volunteer = (event.volunteers || []).find(
      (v: any) => (v.email || "").toLowerCase() === normalized,
    );
    if (!volunteer) {
      throw new ForbiddenException(
        "This Google account isn't on the volunteer list for this event.",
      );
    }

    return {
      volunteer: {
        name: volunteer.name || googleName,
        email: volunteer.email,
        phoneNumber: volunteer.phoneNumber,
      },
    };
  }

  // ── Volunteer Google sign-in via OAuth redirect ──────────────────────────
  // A redirect flow (rather than the in-browser button) so it works with an
  // Authorized *redirect URI* in Google Cloud — no JavaScript-origin setup —
  // and returns a JWT so the volunteer stays signed in across page refreshes.
  private volunteerGoogleClient() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_VOLUNTEER_REDIRECT_URI;
    if (!clientId || !clientSecret || !redirectUri) {
      throw new BadRequestException(
        "Volunteer Google sign-in is not configured on the server",
      );
    }
    return {
      client: new OAuth2Client(clientId, clientSecret, redirectUri),
      clientId,
    };
  }

  // Build the Google consent URL. eventId travels in `state` so the callback
  // knows which event's volunteer allow-list to validate against.
  buildVolunteerGoogleAuthUrl(eventId: string): string {
    if (!eventId) {
      throw new BadRequestException("eventId is required");
    }
    const { client } = this.volunteerGoogleClient();
    return client.generateAuthUrl({
      access_type: "online",
      scope: ["openid", "email", "profile"],
      state: eventId,
      prompt: "select_account",
    });
  }

  // Handle the OAuth callback: exchange the code, verify the id_token, confirm
  // the Gmail is on the event's volunteer list, then mint a volunteer JWT.
  async handleVolunteerGoogleRedirect(code: string, state: string) {
    if (!code || !state) {
      throw new BadRequestException("Missing authorization code");
    }
    const eventId = state;
    const { client, clientId } = this.volunteerGoogleClient();

    let email = "";
    let googleName = "";
    let emailVerified = false;
    try {
      const { tokens } = await client.getToken(code);
      if (!tokens?.id_token) {
        throw new Error("Google response had no id_token");
      }
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: clientId,
      });
      const p: any = ticket.getPayload() || {};
      email = (p.email || "").trim();
      googleName = p.name || "";
      emailVerified = !!p.email_verified;
    } catch {
      throw new UnauthorizedException(
        "Google rejected the sign-in. Please try again.",
      );
    }

    if (!email || !emailVerified) {
      throw new UnauthorizedException(
        "Your Google account email could not be verified.",
      );
    }

    const normalized = email.toLowerCase();
    const event: any = await this.eventModel.findById(eventId).lean();
    if (!event) {
      throw new NotFoundException("Event not found");
    }
    const volunteer = (event.volunteers || []).find(
      (v: any) => (v.email || "").toLowerCase() === normalized,
    );
    if (!volunteer) {
      // Surfaced as a friendly message by the controller.
      throw new ForbiddenException("not_on_list");
    }

    const name = volunteer.name || googleName;
    // 7 days, not the module's 12h default. A volunteer signs in once and
    // works the gate for the run of the event; at 12h their token expired
    // mid-shift and every scan after that was attributed to "Gate scanner"
    // instead of them, silently, because the scan endpoint falls back rather
    // than failing. Still bounded — it is a shared device.
    const token = this.jwtService.sign(
      {
        sub: eventId,
        eventId,
        email: volunteer.email,
        name,
        roles: ["volunteer"],
      },
      { expiresIn: "7d" },
    );

    return { token, eventId, name, email: volunteer.email };
  }

  // Resolve the demo organization for a "Try the dashboard" session. Uses the
  // given demo event's organizer, or falls back to any showcase event's org.
  // Only demo/showcase events qualify, so this can't mint a session for a real
  // organization.
  async resolveDemoOrg(eventId?: string): Promise<{
    organizerId: string;
    focusEventId: string | null;
    kind: "personal" | "professional";
    email: string | null;
    orgName: string | null;
  } | null> {
    let ev: any = null;
    if (eventId) {
      ev = await this.eventModel
        .findOne({ _id: eventId, isDemo: true })
        .select("organizer showcaseKind eventType category")
        .lean()
        .catch(() => null);
    }
    if (!ev) {
      // The full organizer dashboard when there is one to show, whichever
      // demo event happens to be newest.
      ev = await this.eventModel
        .findOne({ isShowcase: true, showcaseKind: "professional" })
        .select("organizer showcaseKind eventType category")
        .sort({ createdAt: -1 })
        .lean();
    }
    if (!ev) {
      ev = await this.eventModel
        .findOne({ isShowcase: true })
        .select("organizer showcaseKind eventType category")
        .sort({ createdAt: -1 })
        .lean();
    }
    if (!ev?.organizer) return null;
    const isPersonal =
      ev.showcaseKind === "personal" ||
      ev.eventType === "personal" ||
      ev.category === "Marriage Function";
    // The individual chatbot resolves "my events" by the account's email, so
    // include the backing organizer's email in the demo token.
    let email: string | null = null;
    let orgName: string | null = null;
    try {
      const org: any = await this.eventModel.db
        .collection("organizers")
        .findOne({ _id: new Types.ObjectId(String(ev.organizer)) });
      email = org?.email || null;
      orgName = org?.organizationName || null;
    } catch {
      // best-effort — falls back to no email (chatbot shows onboarding)
    }
    return {
      organizerId: String(ev.organizer),
      focusEventId: eventId || null,
      kind: isPersonal ? "personal" : "professional",
      email,
      orgName,
    };
  }

  // Admin: update the showcase / demo flags + metadata on an event.
  async setShowcase(id: string, body: any): Promise<Event> {
    const $set: any = {};
    if (body.isShowcase !== undefined) $set.isShowcase = body.isShowcase === true;
    if (body.isDemo !== undefined) $set.isDemo = body.isDemo === true;
    if (body.showcaseKind !== undefined) $set.showcaseKind = body.showcaseKind;
    if (body.showcaseMode !== undefined) $set.showcaseMode = body.showcaseMode;
    if (body.showcaseOrder !== undefined)
      $set.showcaseOrder = Number(body.showcaseOrder) || 0;
    if (body.showcaseBlurb !== undefined)
      $set.showcaseBlurb = body.showcaseBlurb;
    return this.eventModel
      .findByIdAndUpdate(id, { $set }, { new: true })
      .exec();
  }

  // Admin-curated demo events for the public landing "See it in action" grid.
  // Returns only the light fields the cards need, newest showcaseOrder first
  // within each kind (professional / personal).
  async getShowcaseEvents(): Promise<any[]> {
    const events = await this.eventModel
      .find({ isShowcase: true })
      .select(
        "title description showcaseKind showcaseMode showcaseBlurb showcaseOrder eventType category image isDemo organizationName organizer",
      )
      .sort({ showcaseKind: 1, showcaseOrder: 1, createdAt: -1 })
      .lean()
      .exec();
    return events || [];
  }

  // Admin: every real event on the platform (all organizers) so the admin can
  // pick one to copy as a landing-page demo. Excludes events that are already
  // showcase/demo copies. Light fields only + the owning organizer's name.
  async listPlatformEvents(search?: string): Promise<any[]> {
    const filter: any = { isShowcase: { $ne: true } };
    if (search && search.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.title = { $regex: safe, $options: "i" };
    }
    const events: any[] = await this.eventModel
      .find(filter)
      .select(
        "title eventType category startDate endDate image organizer status published createdAt",
      )
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()
      .exec();

    const orgIds = Array.from(
      new Set(events.map((e) => String(e.organizer || "")).filter(Boolean)),
    )
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    const orgs: any[] = orgIds.length
      ? await this.eventModel.db
          .collection("organizers")
          .find({ _id: { $in: orgIds } })
          .project({ organizationName: 1, name: 1, email: 1 })
          .toArray()
      : [];
    const orgById = new Map(orgs.map((o) => [String(o._id), o]));

    return events.map((e) => {
      const o = orgById.get(String(e.organizer || ""));
      return {
        _id: e._id,
        title: e.title,
        eventType: e.eventType,
        category: e.category,
        startDate: e.startDate,
        image: e.image,
        status: e.status,
        published: e.published,
        organizerName: o?.organizationName || o?.name || "Unknown organizer",
        organizerEmail: o?.email || "",
      };
    });
  }

  // Admin: copy a real event into a landing-page demo. The copy is re-homed
  // under the demo organization, stripped of everything that identifies the
  // original organizer / its customers (contacts, links, volunteers, bookings,
  // sold-seat state, slug) and its uploaded images are duplicated so deleting
  // the source event can't break the demo. Dates are shifted into the future so
  // the demo always looks live. Bookings, tickets and other customer records
  // are NOT copied.
  async cloneAsShowcase(
    sourceId: string,
    opts: { kind?: string; fallbackOrganizerId?: string },
  ): Promise<any> {
    if (!Types.ObjectId.isValid(sourceId)) {
      throw new BadRequestException("Invalid event id");
    }
    const src: any = await this.eventModel.findById(sourceId).lean().exec();
    if (!src) throw new NotFoundException("Event not found");

    const isPersonal =
      src.eventType === "personal" || src.category === "Marriage Function";
    const kind =
      opts.kind === "personal" || opts.kind === "professional"
        ? opts.kind
        : isPersonal
          ? "personal"
          : "professional";

    // Demo organizer: same-kind demo's org first, then any demo's, then the
    // caller-supplied fallback (env-configured demo org).
    const sameKind: any = await this.eventModel
      .findOne({ isShowcase: true, showcaseKind: kind })
      .select("organizer")
      .lean();
    const anyDemo: any = sameKind
      ? null
      : await this.eventModel
          .findOne({ isShowcase: true })
          .select("organizer")
          .lean();
    const organizer =
      sameKind?.organizer || anyDemo?.organizer || opts.fallbackOrganizerId;
    if (!organizer) {
      throw new BadRequestException("No demo organization is configured");
    }

    // Deep copy with uploaded images duplicated (see copyUpload).
    const stamp = Date.now().toString(36);
    let n = 0;
    const walk = (v: any): any => {
      if (typeof v === "string") return this.copyUpload(v, `${stamp}${n++}`);
      if (Array.isArray(v)) return v.map(walk);
      if (v instanceof Date) return new Date(v);
      if (v && typeof v === "object") {
        if (typeof v.toHexString === "function") return v;
        const out: any = {};
        for (const k of Object.keys(v)) out[k] = walk(v[k]);
        return out;
      }
      return v;
    };
    const { _id, __v, createdAt, updatedAt, slug, inviteLink, ...rest } = src;
    const doc: any = walk(rest);

    // Shift the schedule so the demo starts ~30 days from now.
    const day = 86400000;
    const start = src.startDate ? new Date(src.startDate).getTime() : Date.now();
    const shift = Math.round((Date.now() + 30 * day - start) / day) * day;
    if (src.startDate) doc.startDate = new Date(start + shift);
    if (src.endDate)
      doc.endDate = new Date(new Date(src.endDate).getTime() + shift);
    if (Array.isArray(doc.functions)) {
      doc.functions = doc.functions.map((f: any) => {
        const t = f?.date ? Date.parse(f.date) : NaN;
        return isNaN(t)
          ? { ...f, isLive: false, announcedAt: undefined }
          : {
              ...f,
              date: new Date(t + shift).toISOString().slice(0, 10),
              isLive: false,
              announcedAt: undefined,
            };
      });
    }

    // Scheduled spaces: each template's bookable slots carry a calendar date
    // ("YYYY-MM-DD"); shift them with the event so they stay in the future.
    if (Array.isArray(doc.scheduledSpaceTemplates)) {
      doc.scheduledSpaceTemplates = doc.scheduledSpaceTemplates.map((t: any) => ({
        ...t,
        slots: Array.isArray(t?.slots)
          ? t.slots.map((s: any) => {
              const d = s?.date ? Date.parse(s.date) : NaN;
              return isNaN(d)
                ? s
                : { ...s, date: new Date(d + shift).toISOString().slice(0, 10) };
            })
          : t?.slots,
      }));
    }

    // Organizer identity → demo identity.
    doc.organizer = String(organizer);
    doc.volunteers = [];
    doc.socialMedia = { facebook: "", instagram: "", twitter: "", linkedin: "" };
    doc.reelLinks = [];
    if (doc.adBar) doc.adBar = { ...doc.adBar, visible: false, message: "" };
    if (doc.marriage) {
      doc.marriage = {
        ...doc.marriage,
        partner1Name: "Aarav",
        partner2Name: "Diya",
        invitationTitle: "",
        hostNames: "",
        contactName: "Eventsh Demo",
        contactPhone: "",
        contactEmail: "",
      };
    }

    // Reset live booking / sold state so the demo shows a fresh, open event.
    const unbook = (arr: any) =>
      Array.isArray(arr)
        ? arr.map((t: any) => {
            const { bookedBy, ...r } = t || {};
            return { ...r, isBooked: false };
          })
        : arr;
    doc.tableTemplates = unbook(doc.tableTemplates);
    doc.venueTables = unbook(doc.venueTables);
    if (Array.isArray(doc.venueRoundTables))
      doc.venueRoundTables = doc.venueRoundTables.map((t: any) => ({
        ...t,
        bookedChairs: [],
        isFullyBooked: false,
      }));
    if (Array.isArray(doc.workshopSessions))
      doc.workshopSessions = doc.workshopSessions.map((w: any) => ({
        ...w,
        bookedSeats: 0,
      }));
    doc.seatMapBookedSeats = [];
    doc.scheduledSpaceBookedSlots = [];
    doc.scheduledSpaceSlotPersons = {};
    if (doc.originalTotalTickets != null)
      doc.totalTickets = doc.originalTotalTickets;

    // Demo / showcase flags.
    doc.isShowcase = true;
    doc.isDemo = true;
    doc.showcaseKind = kind;
    doc.showcaseMode = "eventfront";
    doc.showcaseOrder = 0;
    doc.showcaseBlurb = "";
    doc.published = true;
    doc.visibility = "public";
    doc.status = "published";

    const created = await this.eventModel.create(doc);
    return created.toObject();
  }

  // Duplicate an uploaded file (/uploads/...) under a new name and return the
  // new reference, preserving whether it was a relative path or a full URL.
  // Non-upload strings (and files that can't be copied) pass through unchanged.
  private copyUpload(value: string, tag: string): string {
    const m = /^(https?:\/\/[^/]+)?(\/uploads\/[^?#]+)$/.exec(value);
    if (!m) return value;
    try {
      const rel = m[2].replace(/^\//, "");
      const from = path.resolve(process.cwd(), rel);
      const uploadsRoot = path.resolve(process.cwd(), "uploads") + path.sep;
      if (!from.startsWith(uploadsRoot) || !fs.existsSync(from)) return value;
      const ext = path.extname(from);
      const base = path.basename(from, ext);
      const toName = `demo-${tag}-${base}${ext}`;
      fs.copyFileSync(from, path.join(path.dirname(from), toName));
      const dir = m[2].slice(0, m[2].lastIndexOf("/") + 1);
      return `${m[1] || ""}${dir}${toName}`;
    } catch {
      return value;
    }
  }

  async create(createEventDto: CreateEventDto): Promise<Event> {
    try {
      // Guard against unparseable dates. A blank or malformed startDate/endDate
      // would otherwise become an "Invalid Date" and fail the Mongoose save
      // with a cast error (a 400 with no obvious cause). Marriage events derive
      // their dates from the ceremony list, which can be empty — fall back to
      // "now" so the event still saves.
      const parseDate = (v: any, fallback: Date): Date => {
        if (v === undefined || v === null || v === "") return fallback;
        const d = new Date(v);
        return isNaN(d.getTime()) ? fallback : d;
      };
      const startDate = parseDate(createEventDto.startDate, new Date());
      const endDate = parseDate(
        createEventDto.endDate ?? createEventDto.startDate,
        startDate,
      );

      // Slugs are unique per organizer, not globally — check against this
      // organizer's OTHER events before saving so a collision surfaces as a
      // clear 400 instead of a raw Mongo duplicate-key error from the index.
      const normalizedSlug = createEventDto.slug
        ? normalizeSlug(createEventDto.slug)
        : "";
      if (normalizedSlug) {
        const clash = await this.eventModel
          .findOne({
            organizer: createEventDto.organizerId,
            slug: normalizedSlug,
          })
          .lean();
        if (clash) {
          throw new BadRequestException(
            `You already have an event using the slug "${normalizedSlug}" — choose a different one.`,
          );
        }
      }

      // Initial ticket capacity = sum of visitor-type caps when present,
      // otherwise the flat totalTickets. Stored in originalTotalTickets so the
      // front end can always show "available / original" — purchases later
      // decrement the live counts but never this baseline.
      const initialCapacity =
        Array.isArray(createEventDto.visitorTypes) &&
        createEventDto.visitorTypes.length > 0
          ? createEventDto.visitorTypes.reduce(
              (sum: number, v: any) => sum + (Number(v.maxCount) || 0),
              0,
            )
          : Number(createEventDto.totalTickets) || undefined;

      const event = new this.eventModel({
        title: createEventDto.title,
        description: createEventDto.description,
        slug: normalizedSlug || undefined,
        eventType: createEventDto.eventType,
        // Landing-page showcase / demo flags (admin-created demo events).
        isShowcase: createEventDto.isShowcase === true,
        isDemo: createEventDto.isDemo === true,
        showcaseKind: createEventDto.showcaseKind,
        showcaseMode: createEventDto.showcaseMode || "eventfront",
        showcaseOrder: Number(createEventDto.showcaseOrder) || 0,
        showcaseBlurb: createEventDto.showcaseBlurb,
        category: createEventDto.category,
        startDate,
        time: createEventDto.time,
        endDate,
        endTime: createEventDto.endTime || "",
        organizer: createEventDto.organizerId,
        location: createEventDto.location,
        address: createEventDto.address,
        ticketPrice: createEventDto.ticketPrice,
        totalTickets: initialCapacity,
        originalTotalTickets: initialCapacity,
        visibility: createEventDto.visibility || "public",
        inviteLink: createEventDto.inviteLink,
        tags: createEventDto.tags || [],
        features: createEventDto.features || {
          food: false,
          parking: false,
          wifi: false,
          photography: false,
          security: false,
          accessibility: false,
        },
        ageRestriction: createEventDto.ageRestriction,
        ageRestrictions: createEventDto.ageRestrictions,
        dresscode: createEventDto.dresscode,
        dressCodeTheme: createEventDto.dressCodeTheme,
        specialInstructions: createEventDto.specialInstructions,
        refundPolicy: createEventDto.refundPolicy,
        termsAndConditions: createEventDto.termsAndConditions,
        customSections: createEventDto.customSections || [],
        sectionVisibility: createEventDto.sectionVisibility || {},
        setupTime: createEventDto.setupTime,
        breakdownTime: createEventDto.breakdownTime,
        socialMedia: createEventDto.socialMedia || {
          facebook: "",
          instagram: "",
          twitter: "",
          linkedin: "",
        },
        image: createEventDto.image,
        gallery: createEventDto.gallery || [],
        sponsors: createEventDto.sponsors || [],
        maxSpacesPerVendor:
          createEventDto.maxSpacesPerVendor != null
            ? Number(createEventDto.maxSpacesPerVendor)
            : 1,
        tableTemplates: createEventDto.tableTemplates || [],
        termsAndConditionsforStalls:
          createEventDto.termsAndConditionsforStalls || [],
        venueTables: createEventDto.venueTables || [],
        addOnItems: createEventDto.addOnItems || [],
        visitorTypes: createEventDto.visitorTypes || [],
        seatRowTemplates: createEventDto.seatRowTemplates || [],
        venueSeats: createEventDto.venueSeats || [],
        seatMapBookedSeats: createEventDto.seatMapBookedSeats || [],
        sponsorTypes: createEventDto.sponsorTypes || [],
        showSponsorBar: createEventDto.showSponsorBar ?? true,
        speakers: createEventDto.speakers || [],
        speakerSlotTemplates: createEventDto.speakerSlotTemplates || [],
        venueSpeakerZones: createEventDto.venueSpeakerZones || [],

        // IMPORTANT: venueConfig is now an ARRAY
        venueConfig:
          createEventDto.venueConfig && createEventDto.venueConfig.length > 0
            ? createEventDto.venueConfig
            : [
                {
                  venueConfigId: "venueConfig1",
                  width: 800,
                  height: 500,
                  scale: 0.75,
                  gridSize: 20,
                  showGrid: true,
                  hasMainStage: true,
                  totalRows: 3,
                },
              ],

        roundTableTemplates: createEventDto.roundTableTemplates || [],
        venueRoundTables: createEventDto.venueRoundTables || [],
        workshopSessions: createEventDto.workshopSessions || [],
        workshopPackages: createEventDto.workshopPackages || [],
        scheduledSpaceTemplates: createEventDto.scheduledSpaceTemplates || [],
        venueScheduledSpaces: createEventDto.venueScheduledSpaces || [],
        scheduledSpaceBookedSlots: createEventDto.scheduledSpaceBookedSlots || [],
        scheduledSpaceMultipleSlots:
          createEventDto.scheduledSpaceMultipleSlots !== false,
        venueAnnotations: createEventDto.venueAnnotations || [],
        volunteers: (createEventDto.volunteers || []).map((v) => ({
          name: v.name,
          email: (v.email || "").toLowerCase(),
          phoneNumber: v.phoneNumber,
        })),

        functions: createEventDto.functions || [],
        marriage: createEventDto.marriage || undefined,

        status: createEventDto.status || "draft",
        featured: createEventDto.featured || false,
        // Public Eventfront chatbot config. Explicitly included here (unlike
        // adBar/reelLinks) so the toggle + name persist on CREATE, not just on
        // edit. Defaults keep the widget off for events that don't send it.
        chatbot: createEventDto.chatbot || {
          enabled: false,
          name: "Event Assistant",
          accentColor: "#2563eb",
        },
      });

      const savedEvent = await event.save();

      // Mirror this event's space configs into the templates collection so
      // they're available as picks when the organizer creates future events.
      // Fire-and-forget — never block the create on template capture.
      this.templatesService
        .captureSpaceTemplates(
          createEventDto.organizerId,
          createEventDto.tableTemplates,
        )
        .catch(() => {});
      // Also snapshot each venue as a reusable layout template.
      this.templatesService
        .captureVenueLayoutTemplates(createEventDto.organizerId, createEventDto)
        .catch(() => {});

      return savedEvent;
    } catch (error) {
      // Surface the real reason. Mongoose validation/cast errors carry the
      // offending path(s) in `error.errors` — flatten them into the message so
      // the organizer sees exactly which field failed (e.g. "organizer is
      // required"), and log the full error so it's visible in server logs.
      const fieldMsgs =
        error?.errors && typeof error.errors === "object"
          ? Object.values(error.errors)
              .map((e: any) => e?.message)
              .filter(Boolean)
              .join("; ")
          : "";
      const message =
        fieldMsgs || error?.message || "Event creation failed";
      console.error("[events.create] failed:", message, error?.stack || error);
      throw new BadRequestException({
        statusCode: 400,
        message,
        validationErrors: error?.errors,
      });
    }
  }

  async findAll(page = 1, limit = 50): Promise<{ events: Event[]; total: number }> {
    try {
      const skip = (page - 1) * limit;
      const [events, total] = await Promise.all([
        this.eventModel
          .find()
          .populate("organizer")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .exec(),
        this.eventModel.countDocuments().exec(),
      ]);
      return { events, total };
    } catch (error) {
      console.error("Error fetching events:", error);
      throw error;
    }
  }

  async findById(id: string): Promise<Event> {
    try {
      const event = await this.eventModel
        .findById(id)
        .populate("organizer")
        .exec();

      if (!event) {
        throw new NotFoundException(`Event with ID ${id} not found`);
      }

      return event;
    } catch (error) {
      console.error("Error finding event:", error);
      throw error;
    }
  }

  async findByOrganizer(
    organizerId: string,
    publicOnly = false,
  ): Promise<{ events: Event[]; total: number }> {
    try {
      // The organizer's own dashboard fetches every event; the public
      // storefront passes publicOnly so Private events stay hidden. Match
      // on `$ne: "private"` (not `=== "public"`) so legacy events with a
      // missing/blank visibility still show on the storefront.
      const query: any = { organizer: organizerId };
      if (publicOnly) {
        query.visibility = { $ne: "private" };
      }

      const [events, total] = await Promise.all([
        this.eventModel
          .find(query)
          .populate("organizer")
          .sort({ createdAt: -1 })
          .exec(),
        this.eventModel.countDocuments(query).exec(),
      ]);

      // Only enrich the public read path — this is an extra aggregation
      // query per request, and the organizer's own dashboard (publicOnly
      // false) is the hottest, highest-traffic path through this method on
      // the shared SaaS. Public consumers (the storefront, and Phase-4
      // clients like SingAdvisor whose remaining-capacity math needs a real
      // soldCount) get it; the internal dashboard list is untouched.
      const enrichedEvents = publicOnly
        ? await this.attachSoldCounts(events)
        : events;

      return { events: enrichedEvents, total };
    } catch (error) {
      console.error("Error fetching organizer events:", error);
      throw error;
    }
  }

  // Scoped by design — an event's slug is only unique per organizer, not
  // globally (see the DTO's `slug` comment), so there's no bare
  // "/events/slug/:slug" analog to a single-tenant backend's route. Public
  // read: same visibility filter as findByOrganizer's publicOnly branch.
  async findByOrganizerAndSlug(
    organizerId: string,
    slug: string,
  ): Promise<Event> {
    try {
      const query: any = {
        organizer: organizerId,
        slug: normalizeSlug(slug),
        visibility: { $ne: "private" },
      };
      const event = await this.eventModel
        .findOne(query)
        .populate("organizer")
        .exec();
      if (!event) {
        throw new NotFoundException(
          `Event with slug "${slug}" not found for this organizer`,
        );
      }
      const [enriched] = await this.attachSoldCounts([event]);
      return enriched;
    } catch (error) {
      console.error("Error finding event by organizer + slug:", error);
      throw error;
    }
  }

  // Live-computes each event's per-tier soldCount from the tickets
  // collection and returns plain objects with visitorTypes enriched. Ticket
  // sales are tracked only in the separate `tickets` collection — nothing on
  // the Event document itself stores this — so a Phase-4 client reading raw
  // event documents (e.g. SingAdvisor's `remainingCapacity()` helper, which
  // does `maxCount - soldCount`) would otherwise always get `undefined`.
  // One aggregation covers every event passed in, not one query each.
  private async attachSoldCounts(events: EventDocument[]): Promise<any[]> {
    if (events.length === 0) return [];
    const eventIds = events.map((e) => e._id);
    const ticketsCol = this.eventModel.db.collection("tickets");
    const rows = await ticketsCol
      .aggregate([
        { $match: { eventId: { $in: eventIds }, status: { $ne: "cancelled" } } },
        { $unwind: "$ticketDetails" },
        {
          $group: {
            _id: {
              eventId: "$eventId",
              tierId: "$ticketDetails.tierId",
            },
            sold: { $sum: "$ticketDetails.quantity" },
          },
        },
      ])
      .toArray()
      .catch(() => [] as any[]);

    const soldMap = new Map<string, number>();
    for (const row of rows as any[]) {
      const key = `${row._id.eventId}:${row._id.tierId}`;
      soldMap.set(key, (soldMap.get(key) || 0) + (row.sold || 0));
    }

    return events.map((ev) => {
      const obj: any = ev.toObject ? ev.toObject() : ev;
      if (Array.isArray(obj.visitorTypes)) {
        obj.visitorTypes = obj.visitorTypes.map((vt: any) => ({
          ...vt,
          soldCount: soldMap.get(`${obj._id}:${vt.id}`) || 0,
        }));
      }
      return obj;
    });
  }

  async update(id: string, updateEventDto: UpdateEventDto): Promise<Event> {
    try {
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestException(`Invalid event id: ${id}`);
      }

      // Handle date conversions — guard against invalid date strings so we
      // don't push an "Invalid Date" into a Date field (which throws a cast
      // error during save). A blank/malformed date is dropped rather than
      // failing the whole edit, so saving a wedding whose ceremonies have no
      // date (or an odd format) never 400s — it just leaves the stored date
      // untouched. Mirrors the same defensiveness in create().
      if (updateEventDto.startDate) {
        const d = new Date(updateEventDto.startDate);
        if (isNaN(d.getTime())) {
          delete updateEventDto.startDate;
        } else {
          updateEventDto.startDate = d as any;
        }
      }
      if (updateEventDto.endDate) {
        const d = new Date(updateEventDto.endDate);
        if (isNaN(d.getTime())) {
          delete updateEventDto.endDate;
        } else {
          updateEventDto.endDate = d as any;
        }
      }
      if (
        !updateEventDto.endDate &&
        (updateEventDto.startDate as any) instanceof Date
      ) {
        updateEventDto.endDate = new Date(updateEventDto.startDate) as any;
      }

      // Normalize volunteer emails so the verifyVolunteer lookup matches.
      if (Array.isArray(updateEventDto.volunteers)) {
        updateEventDto.volunteers = updateEventDto.volunteers.map((v) => ({
          name: v.name,
          email: (v.email || "").toLowerCase(),
          phoneNumber: v.phoneNumber,
        }));
      }

      // Slugs are unique per organizer, not globally — checked against this
      // organizer's OTHER events (excluding this one, which may legitimately
      // already own the slug being re-saved unchanged).
      let clearSlug = false;
      if (updateEventDto.slug !== undefined) {
        const normalizedSlug = normalizeSlug(updateEventDto.slug);
        if (normalizedSlug) {
          const current = await this.eventModel
            .findById(id)
            .select("organizer")
            .lean();
          const clash = await this.eventModel
            .findOne({
              _id: { $ne: id },
              organizer: (current as any)?.organizer,
              slug: normalizedSlug,
            })
            .lean();
          if (clash) {
            throw new BadRequestException(
              `You already have another event using the slug "${normalizedSlug}" — choose a different one.`,
            );
          }
          updateEventDto.slug = normalizedSlug;
        } else {
          // Organizer cleared the field — an empty string would still count
          // as a real (colliding) value under the sparse unique index, so
          // this needs an explicit $unset rather than $set-to-"" below.
          delete (updateEventDto as any).slug;
          clearSlug = true;
        }
      }

      const updatedEvent = await this.eventModel
        .findByIdAndUpdate(id, updateEventDto, {
          new: true,
          runValidators: true,
        })
        .populate("organizer")
        .exec();

      if (!updatedEvent) {
        throw new NotFoundException(`Event with ID ${id} not found`);
      }

      if (clearSlug) {
        await this.eventModel.updateOne({ _id: id }, { $unset: { slug: 1 } });
        (updatedEvent as any).slug = undefined;
      }

      // Capture any space templates touched by this update — covers both
      // newly added templates AND legacy events whose tableTemplates were
      // never previously stored in the templates collection.
      const orgId = (updatedEvent as any).organizer?._id || (updatedEvent as any).organizer;
      const tplSource =
        (updateEventDto as any)?.tableTemplates ??
        (updatedEvent as any)?.tableTemplates;
      this.templatesService
        .captureSpaceTemplates(orgId, tplSource)
        .catch(() => {});
      // Snapshot each venue as a reusable layout template (uses the fully
      // merged saved doc so config + placed stalls are current).
      this.templatesService
        .captureVenueLayoutTemplates(orgId, updatedEvent)
        .catch(() => {});

      return updatedEvent;
    } catch (error: any) {
      console.error("Error updating event:", error);
      // Surface Mongoose validation/cast failures as a clear 400 with the
      // offending field, instead of an opaque 500. Helps the organizer fix
      // the actual problem (e.g. a bad number/enum/date in a venue field).
      if (error?.name === "ValidationError") {
        const details = Object.values(error.errors || {})
          .map((e: any) => e.message)
          .join("; ");
        throw new BadRequestException(
          `Event validation failed: ${details || error.message}`,
        );
      }
      if (error?.name === "CastError") {
        throw new BadRequestException(
          `Invalid value for "${error.path}": ${error.message}`,
        );
      }
      // MongoDB rejects any single document over 16 MB. This usually means
      // images/large data were embedded directly in the event (e.g. base64)
      // instead of uploaded as files. Surface it clearly instead of a 500.
      const msg = String(error?.message || "");
      if (
        error?.name === "RangeError" ||
        error?.code === 10334 || // BSONObjectTooLarge
        /out of range|object to insert too large|document is larger|BSONObjectTooLarge/i.test(
          msg,
        )
      ) {
        throw new BadRequestException(
          "This event is too large to save (over MongoDB's 16 MB per-document limit). " +
            "This is usually caused by images embedded directly in the event (base64) " +
            "instead of being uploaded as files. Please re-upload large images/logos as files and try again.",
        );
      }
      throw error;
    }
  }

  // Lightweight toggle for the My Events "Publish" switch — flips the public
  // visibility of the eventfront link without running the full update flow.
  async setPublished(id: string, published: boolean): Promise<Event> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid event id: ${id}`);
    }
    const updated = await this.eventModel
      .findByIdAndUpdate(id, { published }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }
    return updated;
  }

  async setRegistrationFormFields(
    id: string,
    registrationFormFields: {
      stall?: Record<string, boolean>;
      speaker?: Record<string, boolean>;
      roundTable?: Record<string, boolean>;
      workshop?: Record<string, boolean>;
      scheduledSpace?: Record<string, boolean>;
      customFields?: Record<string, any[]>;
    },
  ): Promise<Event> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid event id: ${id}`);
    }
    // Organizer-defined questions: keep only well-formed ones (bounded count
    // and lengths) so the public form can render them without further checks.
    const customFields = sanitizeCustomFormFields(registrationFormFields?.customFields);
    registrationFormFields = { ...registrationFormFields, customFields };
    const updated = await this.eventModel
      .findByIdAndUpdate(id, { registrationFormFields }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }
    return updated;
  }

  async remove(id: string): Promise<Event> {
    try {
      const deletedEvent = await this.eventModel
        .findByIdAndDelete(id)
        .populate("organizer")
        .exec();

      if (!deletedEvent) {
        throw new NotFoundException(`Event with ID ${id} not found`);
      }

      return deletedEvent;
    } catch (error) {
      console.error("Error deleting event:", error);
      throw error;
    }
  }

  async updateStatus(id: string, status: string): Promise<Event> {
    try {
      const updatedEvent = await this.eventModel
        .findByIdAndUpdate(id, { status }, { new: true })
        .populate("organizer")
        .exec();

      if (!updatedEvent) {
        throw new NotFoundException(`Event with ID ${id} not found`);
      }

      return updatedEvent;
    } catch (error) {
      console.error("Error updating event status:", error);
      throw error;
    }
  }

  async searchEvents(query: string): Promise<Event[]> {
    try {
      const searchRegex = new RegExp(query, "i");

      const events = await this.eventModel
        .find({
          $or: [
            { title: { $regex: searchRegex } },
            { description: { $regex: searchRegex } },
            { category: { $regex: searchRegex } },
            { location: { $regex: searchRegex } },
            { tags: { $in: [searchRegex] } },
          ],
        })
        .populate("organizer")
        .sort({ createdAt: -1 })
        .exec();

      return events;
    } catch (error) {
      console.error("Error searching events:", error);
      throw error;
    }
  }
}
