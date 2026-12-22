import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const jwt = require("jsonwebtoken");

// The demo dashboard is open to anyone, so contact and payout details must not
// leave the server in a demo session. Requests without a demo token pass
// through untouched.
const EMAIL_KEY = /email$|^smtpuser$/i;
const PHONE_KEY = /phones?$|phonenumber$|whatsapp(qr)?number$|mobile(number)?$/i;
const PRIVATE_KEY =
  /^(bankaccountnumber|accountholdername|bankifsccode|paynowid|paymenturl|gstnumber|uennumber|pannumber)$/i;

const EMAIL = "demo@example.com";
const PHONE = "+6500000000";

export function maskForDemo(value: any, key = ""): any {
  if (typeof value === "string") {
    if (!value) return value;
    if (EMAIL_KEY.test(key)) return value.includes("@") ? EMAIL : value;
    if (PHONE_KEY.test(key)) return /\d{5}/.test(value) ? PHONE : value;
    if (PRIVATE_KEY.test(key)) return "Hidden in demo";
    return value;
  }
  if (Array.isArray(value)) return value.map((v) => maskForDemo(v, key));
  if (!value || typeof value !== "object") return value;

  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(value)) out[k] = maskForDemo(v, k);
  // An organizer record: its `name` and `address` are the owner's own.
  if (out.organizationName && (out.businessEmail || out.whatsAppNumber)) {
    if (out.name) out.name = "Demo Owner";
    if (out.address) out.address = "Demo address";
  }
  return out;
}

@Injectable()
export class DemoMaskInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const auth = String(req?.headers?.authorization || "");
    let demo = false;
    if (auth.startsWith("Bearer ")) {
      try {
        demo = jwt.decode(auth.slice(7))?.demo === true;
      } catch {
        demo = false;
      }
    }
    return next.handle().pipe(
      map((data) => {
        // Demo sessions are masked throughout. Anyone else only gets masking
        // on the public page of a demo event, whose organizer is the demo's.
        const demoEvent =
          data?.isDemo === true || data?.data?.isDemo === true;
        if (!demo && !demoEvent) return data;
        // Files and streams are left as they are.
        const plain =
          data &&
          typeof data === "object" &&
          !Buffer.isBuffer(data) &&
          typeof data.pipe !== "function" &&
          typeof data.getStream !== "function";
        // Round-trip first so Mongoose documents become ordinary objects.
        return plain ? maskForDemo(JSON.parse(JSON.stringify(data))) : data;
      }),
    );
  }
}
