import { safeLoginDestination } from "@/lib/login-destination";

export function signupResendDestination(next: string | null): string {
  const safe = safeLoginDestination(next);
  return safe.split("?")[0] === "/reset-lozinke" ? "/dashboard" : safe;
}
