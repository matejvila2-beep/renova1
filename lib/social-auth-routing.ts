export const socialProviders = ["google", "facebook"] as const;
export type SocialProvider = typeof socialProviders[number];
export function socialProvider(value: string | null): SocialProvider | undefined {
 return socialProviders.find(provider => provider === value);
}
const paths = new Set(["/dashboard", "/novi-projekt", "/izvodac-profil", "/pretplata"]);
export function socialNext(value: string | null): string {
 if (!value || value.length > 1500 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(value)) return "/dashboard";
 const origin = "https://renova.invalid";
 try {
  const url = new URL(value, origin);
  return url.origin === origin && paths.has(url.pathname) ? url.pathname + url.search : "/dashboard";
 } catch { return "/dashboard"; }
}
export function socialRoleDestination(role: unknown, path: string): string | null {
 if (role !== "client" && role !== "contractor") return null;
 const pathname = path.split("?")[0];
 if (role === "contractor" && pathname === "/novi-projekt") return null;
 if (role === "client" && (pathname === "/izvodac-profil" || pathname === "/pretplata")) return "/dashboard";
 return path;
}
