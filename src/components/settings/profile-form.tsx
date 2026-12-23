"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateProfileAction } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";

export function ProfileForm({ fullName, timezone }: { fullName: string; timezone: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string>();

  return (
    <form
      className="grid max-w-lg gap-4"
      action={async (formData) => {
        const result = await updateProfileAction(formData);
        setMessage(result.error ?? "Profile saved");
        router.refresh();
      }}
    >
      <div>
        <Label>Full name</Label>
        <Input name="fullName" defaultValue={fullName} />
      </div>
      <div>
        <Label>Timezone</Label>
        <Select name="timezone" defaultValue={timezone}>
          <option value="Asia/Manila">Asia/Manila</option>
        </Select>
      </div>
      <Button type="submit">Save profile</Button>
      {message ? <p className="text-sm text-zinc-500">{message}</p> : null}
    </form>
  );
}
