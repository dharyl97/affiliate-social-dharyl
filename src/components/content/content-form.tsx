"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveContentAction } from "@/app/actions/content";
import { ImagePicker, type PickedImage } from "@/components/images/image-picker";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/field";
import { buildFacebookPostMessage, titleFromContent } from "@/lib/facebook/post-format";
import { parseStoredImages } from "@/lib/images";
import { contentSchema, type ContentInput } from "@/lib/validations";
import type { AffiliateProduct, ContentPost, FacebookGroup, FacebookPage } from "@/types/database";

function imagesFromUrls(urls: string[]): PickedImage[] {
  return urls.map((url) => ({ url, path: "" }));
}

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
  const [images, setImages] = useState<PickedImage[]>(imagesFromUrls(parseStoredImages(content?.image_url)));
  const form = useForm<ContentInput>({
    resolver: zodResolver(contentSchema),
    defaultValues: {
      title: content?.title ?? "",
      productId: content?.product_id ?? "",
      caption: content?.caption ?? "",
      affiliateLink: content?.affiliate_link ?? "",
      imageUrls: parseStoredImages(content?.image_url),
      facebookPageId: content?.facebook_page_id ?? "",
      groupIds: selectedGroupIds,
      status: content?.status ?? "approved",
    },
  });

  const caption = useWatch({ control: form.control, name: "caption" });
  const affiliateLink = useWatch({ control: form.control, name: "affiliateLink" });
  const selectedGroups = useWatch({ control: form.control, name: "groupIds" }) ?? [];
  const enabledGroups = groups.filter((group) => group.is_enabled);
  const allGroupsSelected =
    enabledGroups.length > 0 && enabledGroups.every((group) => selectedGroups.includes(group.id));
  const previewMessage = buildFacebookPostMessage(caption, affiliateLink);

  function setPickedImages(next: PickedImage[]) {
    setImages(next);
    form.setValue(
      "imageUrls",
      next.map((image) => image.url),
      { shouldValidate: true },
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (content?.id) data.set("id", content.id);
        data.set("title", titleFromContent(values.caption));
        data.set("productId", values.productId ?? "");
        data.set("caption", values.caption ?? "");
        data.set("affiliateLink", values.affiliateLink ?? "");
        images.forEach((image) => data.append("imageUrls", image.url));
        data.set("facebookPageId", values.facebookPageId ?? "");
        data.set("status", content?.status ?? "approved");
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
      {products.length > 0 ? (
        <div>
          <Label>Saved product</Label>
          <Select
            {...form.register("productId")}
            onChange={(event) => {
              form.setValue("productId", event.target.value);
              const product = products.find((item) => item.id === event.target.value);
              if (product) {
                form.setValue("caption", product.description || product.name);
                form.setValue("affiliateLink", product.affiliate_url);
                setPickedImages(imagesFromUrls(parseStoredImages(product.image_url)));
              }
            }}
          >
            <option value="">Fill in below</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.description || product.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <div>
        <Label>Content</Label>
        <Textarea
          {...form.register("caption")}
          placeholder="cheapest i can find 4 u"
        />
        <FieldError message={form.formState.errors.caption?.message} />
        <p className="mt-1 text-xs text-zinc-500">
          Facebook turns the Shopee link into a clickable link at the top of the post.
        </p>
      </div>
      <div>
        <ImagePicker images={images} onChange={setPickedImages} onError={setError} />
        <FieldError message={form.formState.errors.imageUrls?.message} />
      </div>
      <div>
        <Label>Shopee affiliate link</Label>
        <Input {...form.register("affiliateLink")} placeholder="https://s.shopee.ph/..." />
        <FieldError message={form.formState.errors.affiliateLink?.message} />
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
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <Label>Facebook Groups for manual sharing</Label>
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
          {enabledGroups.length === 0 ? <p className="text-sm text-zinc-500">No groups in the directory yet.</p> : null}
        </div>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Phone preview</p>
        <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-900">
          {previewMessage || "Your content and Shopee link will appear here."}
        </p>
        {images.length > 0 ? (
          <div className={`mt-3 grid gap-2 ${images.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {images.map((image) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={image.url} src={image.url} alt="" className="max-h-80 w-full rounded-xl object-cover" />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-500">Upload one or more images to appear under the caption and link.</p>
        )}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div>
        <Button type="submit" disabled={form.formState.isSubmitting || content?.status === "published"}>
          Save content
        </Button>
      </div>
    </form>
  );
}
