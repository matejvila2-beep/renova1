import { notFound } from "next/navigation";
import { signupResendDestination } from "@/lib/signup-resend";
import SignupResendForm from "./signup-resend-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Potvrda računa | RENOVA", robots: { index: false, follow: false } };

export default async function AccountConfirmation(props: { searchParams: Promise<{ next?: string | string[] }> }) {
  if (process.env.RENOVA_SIGNUP_RESEND_ENABLED !== "true") notFound();
  const { next } = await props.searchParams;
  return <SignupResendForm next={signupResendDestination(typeof next === "string" ? next : null)} />;
}
