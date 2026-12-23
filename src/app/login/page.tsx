import Link from "next/link";
import { LoginForm } from "@/components/auth/auth-form";
import { Card } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Shopee Affiliate</p>
        <h1 className="mt-2 text-2xl font-semibold">Sign in</h1>
        <p className="mt-1 mb-6 text-sm text-zinc-500">Manage Pages, products, content, and schedules.</p>
        <LoginForm />
        <p className="mt-4 text-sm text-zinc-500">
          No account yet?{" "}
          <Link href="/signup" className="font-medium text-teal-700">
            Create one
          </Link>
        </p>
      </Card>
    </div>
  );
}
