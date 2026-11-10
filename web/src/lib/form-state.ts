import type { ErrorKey } from "@/i18n/en";
import type { FieldErrors } from "./validation";

/** Result returned by form Server Actions to `useActionState`. Contains i18n keys, never raw server errors. */
export type FormState =
  | { status: "idle" }
  | { status: "error"; error?: ErrorKey; fields?: FieldErrors; values?: Record<string, string> }
  | { status: "success"; values?: Record<string, string> };

export const idleState: FormState = { status: "idle" };

/** Map Supabase Auth error codes to user-facing messages. Unknown → generic (details stay in server logs). */
export function authErrorKey(code: string | undefined, status?: number): ErrorKey {
  switch (code) {
    case "invalid_credentials":
      return "invalidCredentials";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rateLimited";
    case "weak_password":
      return "passwordWeak";
    case "same_password":
      return "passwordSame";
    case "current_password_required":
    case "session_not_found":
    case "session_expired":
      return "sessionMissing";
    default:
      return status === 429 ? "rateLimited" : "generic";
  }
}
