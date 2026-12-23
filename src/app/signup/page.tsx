import Link from "next/link";
import { SignupForm } from "@/components/auth/auth-form";
import { Card } from "@/components/ui/card";

export default function SignupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Shopee Affiliate</p>
        <h1 className="mt-2 text-2xl font-semibold">Create account</h1>
        <p className="mt-1 mb-6 text-sm text-zinc-500">Your records stay private to your login.</p>
        <SignupForm />
        <p className="mt-4 text-sm text-zinc-500">
          Already registered?{" "}
          <Link href="/login" className="font-medium text-teal-700">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
