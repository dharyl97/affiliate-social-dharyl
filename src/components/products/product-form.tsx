"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveProductAction } from "@/app/actions/products";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Textarea } from "@/components/ui/field";
import { buildFacebookPostMessage } from "@/lib/facebook/post-format";
import { productSchema, type ProductInput } from "@/lib/validations";
import type { AffiliateProduct } from "@/types/database";

export function ProductForm({ product }: { product?: AffiliateProduct }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [imageUrl, setImageUrl] = useState(product?.image_url ?? "");
  const [imagePath, setImagePath] = useState(product?.image_path ?? "");
  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      affiliateUrl: product?.affiliate_url ?? "",
      imageUrl: product?.image_url ?? "",
      status: product?.status ?? "active",
    },
  });

  const content = useWatch({ control: form.control, name: "description" }) ?? "";
  const affiliateUrl = useWatch({ control: form.control, name: "affiliateUrl" }) ?? "";
  const previewMessage = buildFacebookPostMessage(content, affiliateUrl);

  async function upload(file: File) {
    const data = new FormData();
    data.set("file", file);
    const response = await fetch("/api/products/upload", { method: "POST", body: data });
    const json = (await response.json()) as { error?: string; url?: string; path?: string };
    if (!response.ok || !json.url || !json.path) {
      setError(json.error ?? "Upload failed");
      return;
    }
    setImageUrl(json.url);
    setImagePath(json.path);
    form.setValue("imageUrl", json.url, { shouldValidate: true });
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (product?.id) data.set("id", product.id);
        data.set("description", values.description ?? "");
        data.set("affiliateUrl", values.affiliateUrl);
        data.set("imageUrl", imageUrl);
        data.set("imagePath", imagePath);
        data.set("status", values.status ?? "active");
        const result = await saveProductAction(data);
        if (result.error) {
          setError(result.error);
          return;
        }
        router.push("/products");
        router.refresh();
      })}
    >
      <div>
        <Label>Content</Label>
        <Textarea
          {...form.register("description")}
          placeholder="cheapest i can find 4 u"
        />
        <FieldError message={form.formState.errors.description?.message} />
        <p className="mt-1 text-xs text-zinc-500">
          This text goes at the top of the Facebook post. The Shopee link is added after it and becomes clickable.
        </p>
      </div>
      <div>
        <Label>Image</Label>
        <Input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <FieldError message={form.formState.errors.imageUrl?.message} />
      </div>
      <div>
        <Label>Shopee affiliate link</Label>
        <Input {...form.register("affiliateUrl")} placeholder="https://s.shopee.ph/..." />
        <FieldError message={form.formState.errors.affiliateUrl?.message} />
      </div>
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Phone preview</p>
        <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-900">
          {previewMessage || "Your content and Shopee link will appear here."}
        </p>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="mt-3 max-h-80 w-full rounded-xl object-cover" />
        ) : (
          <p className="mt-3 text-sm text-zinc-500">Upload the image that should appear under the link.</p>
        )}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {product ? "Save product" : "Add product"}
        </Button>
      </div>
    </form>
  );
}
