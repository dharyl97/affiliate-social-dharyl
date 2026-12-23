"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveScheduleAction } from "@/app/actions/schedules";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/field";
import {
  DEFAULT_BATCH_TIMES,
  DEFAULT_STAGGER_HOURS,
  WEEKDAYS,
  manilaTime,
  manilaWeekday,
} from "@/lib/scheduler/weekly";
import { scheduleSchema, type ScheduleInput } from "@/lib/validations";
import type { AffiliateProduct, FacebookGroup, FacebookPage, PostingSchedule } from "@/types/database";

function productLabel(product: AffiliateProduct) {
  return product.description || product.name;
}

export function ScheduleForm({
  schedule,
  products,
  pages,
  groups,
  selectedGroupIds,
  selectedProductId,
}: {
  schedule?: PostingSchedule;
  products: AffiliateProduct[];
  pages: Array<FacebookPage & { accountName?: string }>;
  groups: FacebookGroup[];
  selectedGroupIds: string[];
  selectedProductId?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const form = useForm<ScheduleInput>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      productId: selectedProductId ?? "",
      facebookPageId: schedule?.facebook_page_id ?? "",
      weekdays: schedule ? [manilaWeekday(schedule.scheduled_at)] : [],
      batchTimes: schedule ? [manilaTime(schedule.scheduled_at)] : DEFAULT_BATCH_TIMES,
      staggerHours: schedule ? 0 : DEFAULT_STAGGER_HOURS,
      groupIds: selectedGroupIds,
    },
  });
  const selectedGroups = useWatch({ control: form.control, name: "groupIds" }) ?? [];
  const selectedDays = useWatch({ control: form.control, name: "weekdays" }) ?? [];
  const batchTimes = useWatch({ control: form.control, name: "batchTimes" }) ?? [];
  const staggerHours = useWatch({ control: form.control, name: "staggerHours" }) ?? 0;
  const enabledGroups = groups.filter((group) => group.is_enabled);
  const allGroupsSelected =
    enabledGroups.length > 0 && enabledGroups.every((group) => selectedGroups.includes(group.id));
  const allDaysSelected = WEEKDAYS.every((day) => selectedDays.includes(day.id));

  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (schedule?.id) data.set("id", schedule.id);
        data.set("productId", values.productId);
        data.set("facebookPageId", values.facebookPageId);
        values.weekdays.forEach((day) => data.append("weekdays", String(day)));
        values.batchTimes.forEach((time) => data.append("batchTimes", time));
        data.set("staggerHours", String(values.staggerHours ?? 0));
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
        <Label>Product</Label>
        <Select {...form.register("productId")}>
          <option value="">Select a product</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {productLabel(product)}
            </option>
          ))}
        </Select>
        <FieldError message={form.formState.errors.productId?.message} />
        {products.length === 0 ? (
          <p className="mt-1 text-xs text-zinc-500">Add a product first. The product already has the content, images, and Shopee link.</p>
        ) : null}
      </div>
      <div>
        <Label>Facebook Page</Label>
        <Select {...form.register("facebookPageId")}>
          <option value="">Select a Page</option>
          {pages.filter((page) => page.is_enabled).map((page) => (
            <option key={page.id} value={page.id}>
              {page.accountName ? `${page.name} · ${page.accountName}` : page.name}
            </option>
          ))}
        </Select>
        <FieldError message={form.formState.errors.facebookPageId?.message} />
      </div>
      <div className="md:col-span-2">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <Label>Days of the week</Label>
          {schedule ? null : (
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={allDaysSelected}
                onChange={(event) => {
                  form.setValue("weekdays", event.target.checked ? WEEKDAYS.map((day) => day.id) : [], {
                    shouldValidate: true,
                  });
                }}
              />
              Select all days
            </label>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {WEEKDAYS.map((day) => (
            <label key={day.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={selectedDays.includes(day.id)}
                onChange={(event) => {
                  if (schedule) {
                    form.setValue("weekdays", [day.id], { shouldValidate: true });
                    return;
                  }
                  form.setValue(
                    "weekdays",
                    event.target.checked
                      ? [...selectedDays, day.id]
                      : selectedDays.filter((value) => value !== day.id),
                    { shouldValidate: true },
                  );
                }}
              />
              {day.label}
            </label>
          ))}
        </div>
        <FieldError message={form.formState.errors.weekdays?.message} />
      </div>
      <div className="md:col-span-2">
        <Label>Posting times (Asia/Manila)</Label>
        <div className="grid gap-2">
          {batchTimes.map((time, index) => (
            <div key={`${time}-${index}`} className="flex gap-2">
              <Input
                type="time"
                value={time}
                onChange={(event) => {
                  const next = [...batchTimes];
                  next[index] = event.target.value;
                  form.setValue("batchTimes", next, { shouldValidate: true });
                }}
              />
              {schedule || batchTimes.length === 1 ? null : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    form.setValue(
                      "batchTimes",
                      batchTimes.filter((_, itemIndex) => itemIndex !== index),
                      { shouldValidate: true },
                    )
                  }
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
        </div>
        {schedule ? null : (
          <Button
            type="button"
            variant="secondary"
            className="mt-2"
            onClick={() => form.setValue("batchTimes", [...batchTimes, "12:00"], { shouldValidate: true })}
          >
            Add posting time
          </Button>
        )}
        <p className="mt-2 text-xs text-zinc-500">
          Example: 7:00 AM, 1:00 PM, and 9:00 PM. Groups are split across these times.
        </p>
        <FieldError message={form.formState.errors.batchTimes?.message} />
      </div>
      {schedule ? null : (
        <div className="md:col-span-2">
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={Number(staggerHours) > 0}
              onChange={(event) => form.setValue("staggerHours", event.target.checked ? DEFAULT_STAGGER_HOURS : 0)}
            />
            Split each batch: half at the posting time, half {DEFAULT_STAGGER_HOURS} hours later
          </label>
          <p className="mt-1 text-xs text-zinc-500">
            This keeps group share tasks from arriving all at once. The Page posts once per selected day, at the first batch.
          </p>
        </div>
      )}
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
