"use client";

import { useActionState } from "react";
import { FormAlert, SelectField, SubmitButton, TextField } from "@/components/forms/fields";
import type { Dictionary, Locale } from "@/i18n";
import { localeNames, locales } from "@/i18n";
import { idleState } from "@/lib/form-state";
import { updateProfileAction } from "@/server/actions/profile";

export function ProfileForm({
  t,
  initial,
  timezones,
}: {
  t: Pick<Dictionary, "profile" | "errors">;
  initial: { fullName: string; email: string; locale: Locale; timezone: string };
  timezones: readonly string[];
}) {
  const [state, action] = useActionState(updateProfileAction, idleState);
  const v = (k: "fullName" | "locale" | "timezone") => (state.status !== "idle" ? (state.values?.[k] ?? initial[k]) : initial[k]);
  const fe = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);

  return (
    <form action={action} className="grid gap-6" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      {state.status === "success" && <FormAlert tone="success">{t.profile.saved}</FormAlert>}
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          label={t.profile.fullName}
          name="fullName"
          autoComplete="name"
          required
          maxLength={100}
          defaultValue={v("fullName")}
          key={`n-${v("fullName")}`}
          error={fe("fullName")}
        />
        <TextField label={t.profile.email} type="email" value={initial.email} readOnly disabled hint={t.profile.emailHint} />
        <SelectField
          label={t.profile.language}
          name="locale"
          defaultValue={v("locale")}
          key={`l-${v("locale")}`}
          options={locales.map((l) => ({ value: l, label: localeNames[l] }))}
          error={fe("locale")}
        />
        <SelectField
          label={t.profile.timezone}
          name="timezone"
          defaultValue={v("timezone")}
          key={`tz-${v("timezone")}`}
          hint={t.profile.timezoneHint}
          options={timezones.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))}
          error={fe("timezone")}
        />
      </div>
      <div>
        <SubmitButton label={t.profile.save} pendingLabel={t.profile.saving} />
      </div>
    </form>
  );
}
