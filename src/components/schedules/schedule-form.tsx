"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveScheduleAction } from "@/app/actions/schedules";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/field";
import { scheduleSchema, type ScheduleInput } from "@/lib/validations";
import type { ContentPost, FacebookGroup, FacebookPage, PostingSchedule } from "@/types/database";

export function ScheduleForm({
  schedule,
  contents,
  pages,
  groups,
  selectedGroupIds,
}: {
  schedule?: PostingSchedule & { scheduledLocal?: string; recurrenceEndLocal?: string };
  contents: ContentPost[];
  pages: FacebookPage[];
  groups: FacebookGroup[];
  selectedGroupIds: string[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const form = useForm<ScheduleInput>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      contentPostId: schedule?.content_post_id ?? "",
      facebookPageId: schedule?.facebook_page_id ?? "",
      scheduledLocal: schedule?.scheduledLocal ?? "",
      recurrenceRule: schedule?.recurrence_rule ?? "none",
      recurrenceEndLocal: schedule?.recurrenceEndLocal ?? "",
      groupIds: selectedGroupIds,
    },
  });
  const selectedGroups = useWatch({ control: form.control, name: "groupIds" }) ?? [];
  const enabledGroups = groups.filter((group) => group.is_enabled);
  const allGroupsSelected =
    enabledGroups.length > 0 && enabledGroups.every((group) => selectedGroups.includes(group.id));

  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (schedule?.id) data.set("id", schedule.id);
        data.set("contentPostId", values.contentPostId);
        data.set("facebookPageId", values.facebookPageId);
        data.set("scheduledLocal", values.scheduledLocal);
        data.set("recurrenceRule", values.recurrenceRule);
        data.set("recurrenceEndLocal", values.recurrenceEndLocal ?? "");
        values.groupIds.forEach((id) => data.append("groupIds", id));
        const result = await saveScheduleAction(data);
        if (result.error) {
          setError(result.error);
          return;
        }
        router.refresh();
      })}
    >
      <div>
        <Label>Approved content</Label>
        <Select {...form.register("contentPostId")}>
          <option value="">Select content</option>
          {contents.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </Select>
        <FieldError message={form.formState.errors.contentPostId?.message} />
      </div>
      <div>
        <Label>Facebook Page</Label>
        <Select {...form.register("facebookPageId")}>
          <option value="">Select a Page</option>
          {pages.filter((page) => page.is_enabled).map((page) => (
            <option key={page.id} value={page.id}>
              {page.name}
            </option>
          ))}
        </Select>
        <FieldError message={form.formState.errors.facebookPageId?.message} />
      </div>
      <div>
        <Label>Date and time (Asia/Manila)</Label>
        <Input type="datetime-local" {...form.register("scheduledLocal")} />
        <FieldError message={form.formState.errors.scheduledLocal?.message} />
      </div>
      <div>
        <Label>Recurrence</Label>
        <Select {...form.register("recurrenceRule")}>
          <option value="none">Does not repeat</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </Select>
      </div>
      <div>
        <Label>Recurrence end (optional)</Label>
        <Input type="datetime-local" {...form.register("recurrenceEndLocal")} />
      </div>
      <div className="md:col-span-2">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <Label>Intended Facebook Groups (manual sharing)</Label>
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={allGroupsSelected}
              disabled={enabledGroups.length === 0}
              onChange={(event) => {
                form.setValue(
                  "groupIds",
                  event.target.checked ? enabledGroups.map((group) => group.id) : [],
                );
              }}
            />
            Select all groups
          </label>
        </div>
        <p className="mb-2 text-xs text-zinc-500">
          {selectedGroups.length} of {enabledGroups.length} groups selected
        </p>
        <div className="grid max-h-80 gap-2 overflow-y-auto rounded-xl border border-zinc-200 p-3 md:grid-cols-2">
          {enabledGroups.map((group) => (
            <label key={group.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selectedGroups.includes(group.id)}
                onChange={(event) => {
                  const current = form.getValues("groupIds");
                  form.setValue(
                    "groupIds",
                    event.target.checked ? [...current, group.id] : current.filter((id) => id !== group.id),
                  );
                }}
              />
              {group.name}
            </label>
          ))}
          {enabledGroups.length === 0 ? <p className="text-sm text-zinc-500">No groups in the directory yet.</p> : null}
        </div>
      </div>
      {error ? <p className="md:col-span-2 text-sm text-red-600">{error}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {schedule ? "Update schedule" : "Create schedule"}
        </Button>
      </div>
    </form>
  );
}
