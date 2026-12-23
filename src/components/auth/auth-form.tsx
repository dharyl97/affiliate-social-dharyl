"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginAction, signupAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { loginSchema, signupSchema, type LoginInput, type SignupInput } from "@/lib/validations";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        data.set("email", values.email);
        data.set("password", values.password);
        const result = await loginAction(data);
        if (result?.error) setError(result.error);
      })}
    >
      <div>
        <Label>Email</Label>
        <Input type="email" autoComplete="email" {...form.register("email")} />
        <FieldError message={form.formState.errors.email?.message} />
      </div>
      <div>
        <Label>Password</Label>
        <Input type="password" autoComplete="current-password" {...form.register("password")} />
        <FieldError message={form.formState.errors.password?.message} />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
        Sign in
      </Button>
    </form>
  );
}

export function SignupForm() {
  const [error, setError] = useState<string>();
  const form = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", email: "", password: "" },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        data.set("fullName", values.fullName);
        data.set("email", values.email);
        data.set("password", values.password);
        const result = await signupAction(data);
        if (result?.error) setError(result.error);
      })}
    >
      <div>
        <Label>Full name</Label>
        <Input autoComplete="name" {...form.register("fullName")} />
        <FieldError message={form.formState.errors.fullName?.message} />
      </div>
      <div>
        <Label>Email</Label>
        <Input type="email" autoComplete="email" {...form.register("email")} />
        <FieldError message={form.formState.errors.email?.message} />
      </div>
      <div>
        <Label>Password</Label>
        <Input type="password" autoComplete="new-password" {...form.register("password")} />
        <FieldError message={form.formState.errors.password?.message} />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
        Create account
      </Button>
    </form>
  );
}
