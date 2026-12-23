"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveContentAction } from "@/app/actions/content";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/field";
import { buildFacebookPostMessage } from "@/lib/facebook/post-format";
import { contentSchema, type ContentInput } from "@/lib/validations";
import type { AffiliateProduct, ContentPost, FacebookGroup, FacebookPage } from "@/types/database";

export function ContentForm({
  content,
  products,
  pages,
  groups,
  selectedGroupIds,
}: {
  content?: ContentPost;
  products: AffiliateProduct[];
  pages: FacebookPage[];
  groups: FacebookGroup[];
  selectedGroupIds: string[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const form = useForm<ContentInput>({
    resolver: zodResolver(contentSchema),
    defaultValues: {
      title: content?.title ?? "",
      productId: content?.product_id ?? "",
      caption: content?.caption ?? "",
      affiliateLink: content?.affiliate_link ?? "",
      imageUrl: content?.image_url ?? "",
      facebookPageId: content?.facebook_page_id ?? "",
      groupIds: selectedGroupIds,
      status: content?.status ?? "draft",
    },
  });

  const caption = useWatch({ control: form.control, name: "caption" });
  const affiliateLink = useWatch({ control: form.control, name: "affiliateLink" });
  const imageUrl = useWatch({ control: form.control, name: "imageUrl" });
  const selectedGroups = useWatch({ control: form.control, name: "groupIds" }) ?? [];
  const previewMessage = buildFacebookPostMessage(caption, affiliateLink);

  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (content?.id) data.set("id", content.id);
        data.set("title", values.title);
        data.set("productId", values.productId ?? "");
        data.set("caption", values.caption ?? "");
        data.set("affiliateLink", values.affiliateLink ?? "");
        data.set("imageUrl", values.imageUrl ?? "");
        data.set("facebookPageId", values.facebookPageId ?? "");
        data.set("status", values.status);
        values.groupIds.forEach((id) => data.append("groupIds", id));
        const result = await saveContentAction(data);
        if (result.error) {
          setError(result.error);
          return;
        }
        router.push("/content");
        router.refresh();
      })}
    >
      <div className="md:col-span-2">
        <Label>Content title</Label>
        <Input {...form.register("title")} />
        <FieldError message={form.formState.errors.title?.message} />
      </div>
      <div>
        <Label>Product</Label>
        <Select
          {...form.register("productId")}
          onChange={(event) => {
            form.setValue("productId", event.target.value);
            const product = products.find((item) => item.id === event.target.value);
            if (product) {
              form.setValue("affiliateLink", product.affiliate_url);
              form.setValue("imageUrl", product.image_url ?? "");
              if (!form.getValues("title")) form.setValue("title", product.name);
              if (!form.getValues("caption") && product.description) {
                form.setValue("caption", product.description);
              }
            }
          }}
        >
          <option value="">None</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </Select>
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
      </div>
      <div className="md:col-span-2">
        <Label>Caption</Label>
        <Textarea
          {...form.register("caption")}
          placeholder="cheapest i can find 4 u"
        />
        <p className="mt-1 text-xs text-zinc-500">
          Plain text only. The Shopee link is added after this, and Facebook turns it into a clickable link.
        </p>
      </div>
      <div>
        <Label>Affiliate link</Label>
        <Input {...form.register("affiliateLink")} />
      </div>
      <div>
        <Label>Product image URL</Label>
        <Input {...form.register("imageUrl")} />
        <p className="mt-1 text-xs text-zinc-500">
          Upload the image on the product first. On Facebook, tapping the photo opens the photo. People open Shopee from the link in the caption.
        </p>
      </div>
      <div>
        <Label>Status</Label>
        <Select {...form.register("status")}>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
          <option value="failed">Failed</option>
        </Select>
      </div>
      <div className="md:col-span-2">
        <Label>Facebook Groups for manual sharing</Label>
        <div className="grid gap-2 rounded-xl border border-zinc-200 p-3 md:grid-cols-2">
          {groups.filter((group) => group.is_enabled).map((group) => (
            <label key={group.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                value={group.id}
                checked={selectedGroups.includes(group.id)}
                onChange={(event) => {
                  const current = form.getValues("groupIds");
                  form.setValue(
                    "groupIds",
                    event.target.checked
                      ? [...current, group.id]
                      : current.filter((id) => id !== group.id),
                  );
                }}
              />
              {group.name}
            </label>
          ))}
          {groups.length === 0 ? <p className="text-sm text-zinc-500">No groups in the directory yet.</p> : null}
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Selected Groups create manual sharing tasks later. They are not published through a Graph API.
        </p>
      </div>
      <div className="md:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Phone preview</p>
        <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-900">
          {previewMessage || "Your caption and Shopee link will appear here."}
        </p>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="mt-3 max-h-80 w-full rounded-xl object-cover" />
        ) : (
          <p className="mt-3 text-sm text-zinc-500">Add a product image to post it like a photo on Facebook.</p>
        )}
      </div>
      {error ? <p className="md:col-span-2 text-sm text-red-600">{error}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={form.formState.isSubmitting || content?.status === "published"}>
          Save content
        </Button>
      </div>
    </form>
  );
}
