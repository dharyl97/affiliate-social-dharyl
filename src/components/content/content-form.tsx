"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveContentAction } from "@/app/actions/content";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/field";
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

  const productId = useWatch({ control: form.control, name: "productId" });
  const selectedGroups = useWatch({ control: form.control, name: "groupIds" }) ?? [];
  const selectedProduct = useMemo(
    () => products.find((product) => product.id === productId),
    [productId, products],
  );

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
        <Textarea {...form.register("caption")} />
      </div>
      <div>
        <Label>Affiliate link</Label>
        <Input {...form.register("affiliateLink")} />
      </div>
      <div>
        <Label>Product image URL</Label>
        <Input {...form.register("imageUrl")} />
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
      {selectedProduct?.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={selectedProduct.image_url} alt="" className="h-28 w-28 rounded-xl object-cover" />
      ) : null}
      {error ? <p className="md:col-span-2 text-sm text-red-600">{error}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={form.formState.isSubmitting || content?.status === "published"}>
          Save content
        </Button>
      </div>
    </form>
  );
}
