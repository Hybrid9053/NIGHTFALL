"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert, PasswordField, SelectField, SubmitButton, TextField } from "@/components/forms/fields";
import type { Dictionary } from "@/i18n";
import { localeNames, locales, type Locale } from "@/i18n";
import { idleState, type FormState } from "@/lib/form-state";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction } from "@/server/actions/auth";

type T = Pick<Dictionary, "auth" | "errors" | "language">;

function useForm(action: (s: FormState, f: FormData) => Promise<FormState>) {
  return useActionState(action, idleState);
}

/** Translate a field error key (or undefined). */
function fe(t: T, state: FormState, field: string): string | undefined {
  if (state.status !== "error") return undefined;
  const key = state.fields?.[field];
  return key ? t.errors[key] : undefined;
}
function val(state: FormState, field: string, fallback = ""): string {
  return state.status !== "idle" ? (state.values?.[field] ?? fallback) : fallback;
}

/* -------------------------------------------------------------------------- */
export function LoginForm({ t, next }: { t: T; next?: string }) {
  const [state, action] = useForm(loginAction);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      <input type="hidden" name="next" value={next ?? ""} />
      <TextField
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        autoFocus
        defaultValue={val(state, "email")}
        key={`email-${val(state, "email")}`}
        error={fe(t, state, "email")}
      />
      <PasswordField
        label={t.auth.password}
        name="password"
        autoComplete="current-password"
        required
        showLabel={t.auth.showPassword}
        hideLabel={t.auth.hidePassword}
        error={fe(t, state, "password")}
      />
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-text-soft underline-offset-4 hover:text-platinum hover:underline">
          {t.auth.forgotLink}
        </Link>
      </div>
      <SubmitButton label={t.auth.signIn} pendingLabel={t.auth.signingIn} />
    </form>
  );
}

/* -------------------------------------------------------------------------- */
export function ForgotPasswordForm({ t }: { t: T }) {
  const [state, action] = useForm(forgotPasswordAction);
  if (state.status === "success") return <FormAlert tone="success">{t.auth.forgotSent}</FormAlert>;
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      <TextField
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        autoFocus
        defaultValue={val(state, "email")}
        error={fe(t, state, "email")}
      />
      <SubmitButton label={t.auth.sendLink} pendingLabel={t.auth.sending} />
    </form>
  );
}

/* -------------------------------------------------------------------------- */
function NewPasswordFields({ t, state }: { t: T; state: FormState }) {
  return (
    <>
      <PasswordField
        label={t.auth.newPassword}
        name="password"
        autoComplete="new-password"
        required
        minLength={10}
        hint={t.auth.passwordHint}
        showLabel={t.auth.showPassword}
        hideLabel={t.auth.hidePassword}
        error={fe(t, state, "password")}
      />
      <PasswordField
        label={t.auth.confirmPassword}
        name="confirmPassword"
        autoComplete="new-password"
        required
        showLabel={t.auth.showPassword}
        hideLabel={t.auth.hidePassword}
        error={fe(t, state, "confirmPassword")}
      />
    </>
  );
}

export function ResetPasswordForm({ t }: { t: T }) {
  const [state, action] = useForm(resetPasswordAction);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      <NewPasswordFields t={t} state={state} />
      <SubmitButton label={t.auth.savePassword} pendingLabel={t.auth.saving} />
    </form>
  );
}

/* -------------------------------------------------------------------------- */
export function RegisterForm({ t, email, locale }: { t: T; email: string; locale: Locale }) {
  const [state, action] = useForm(registerAction);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      <TextField label={t.auth.email} type="email" value={email} readOnly disabled autoComplete="username" />
      <TextField
        label={t.auth.fullName}
        name="fullName"
        autoComplete="name"
        required
        maxLength={100}
        autoFocus
        defaultValue={val(state, "fullName")}
        error={fe(t, state, "fullName")}
      />
      <SelectField
        label={t.language.label}
        name="locale"
        defaultValue={val(state, "locale", locale)}
        options={locales.map((l) => ({ value: l, label: localeNames[l] }))}
        error={fe(t, state, "locale")}
      />
      <NewPasswordFields t={t} state={state} />
      <SubmitButton label={t.auth.createAccount} pendingLabel={t.auth.creating} />
    </form>
  );
}
