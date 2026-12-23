"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveGroupAction } from "@/app/actions/groups";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/field";
import { groupSchema, type GroupInput } from "@/lib/validations";
import type { FacebookAccount, FacebookGroup, FacebookPage } from "@/types/database";

export function GroupForm({
  group,
  accounts,
  pages,
}: {
  group?: FacebookGroup;
  accounts: Pick<FacebookAccount, "id" | "name">[];
  pages: Pick<FacebookPage, "id" | "name">[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const form = useForm<GroupInput>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: group?.name ?? "",
      url: group?.url ?? "",
      description: group?.description ?? "",
      notes: group?.notes ?? "",
      facebookAccountId: group?.facebook_account_id ?? "",
      facebookPageId: group?.facebook_page_id ?? "",
      isEnabled: group?.is_enabled ?? true,
      allowsPageParticipation: group?.allows_page_participation ?? false,
    },
  });

  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (group?.id) data.set("id", group.id);
        data.set("name", values.name);
        data.set("url", values.url);
        data.set("description", values.description ?? "");
        data.set("notes", values.notes ?? "");
        data.set("facebookAccountId", values.facebookAccountId ?? "");
        data.set("facebookPageId", values.facebookPageId ?? "");
        if (values.isEnabled) data.set("isEnabled", "true");
        if (values.allowsPageParticipation) data.set("allowsPageParticipation", "true");
        const result = await saveGroupAction(data);
        if (result.error) {
          setError(result.error);
          return;
        }
        form.reset();
        router.refresh();
      })}
    >
      <div>
        <Label>Group name</Label>
        <Input {...form.register("name")} />
        <FieldError message={form.formState.errors.name?.message} />
      </div>
      <div>
        <Label>Facebook Group URL</Label>
        <Input {...form.register("url")} />
        <FieldError message={form.formState.errors.url?.message} />
      </div>
      <div className="md:col-span-2">
        <Label>Description</Label>
        <Textarea {...form.register("description")} />
      </div>
      <div className="md:col-span-2">
        <Label>Notes</Label>
        <Textarea {...form.register("notes")} />
      </div>
      <div>
        <Label>Related Facebook account</Label>
        <Select {...form.register("facebookAccountId")}>
          <option value="">None</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label>Related Facebook Page</Label>
        <Select {...form.register("facebookPageId")}>
          <option value="">None</option>
          {pages.map((page) => (
            <option key={page.id} value={page.id}>
              {page.name}
            </option>
          ))}
        </Select>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...form.register("isEnabled")} />
        Enabled
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...form.register("allowsPageParticipation")} />
        Group permits Pages to participate
      </label>
      {error ? <p className="md:col-span-2 text-sm text-red-600">{error}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {group ? "Save group" : "Add group"}
        </Button>
      </div>
    </form>
  );
}
