"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveProductAction } from "@/app/actions/products";
import { ImagePicker, type PickedImage } from "@/components/images/image-picker";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Textarea } from "@/components/ui/field";
import { buildFacebookPostMessage } from "@/lib/facebook/post-format";
import { parseStoredImages } from "@/lib/images";
import { productSchema, type ProductInput } from "@/lib/validations";
import type { AffiliateProduct } from "@/types/database";

function initialImages(product?: AffiliateProduct): PickedImage[] {
  const urls = parseStoredImages(product?.image_url);
  const paths = parseStoredImages(product?.image_path);
  return urls.map((url, index) => ({ url, path: paths[index] ?? "" }));
}

export function ProductForm({ product }: { product?: AffiliateProduct }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [images, setImages] = useState<PickedImage[]>(initialImages(product));
  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      affiliateUrl: product?.affiliate_url ?? "",
      imageUrls: parseStoredImages(product?.image_url),
      status: product?.status ?? "active",
    },
  });

  const content = useWatch({ control: form.control, name: "description" }) ?? "";
  const affiliateUrl = useWatch({ control: form.control, name: "affiliateUrl" }) ?? "";
  const previewMessage = buildFacebookPostMessage(content, affiliateUrl);

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (product?.id) data.set("id", product.id);
        data.set("description", values.description ?? "");
        data.set("affiliateUrl", values.affiliateUrl);
        images.forEach((image) => {
          data.append("imageUrls", image.url);
          data.append("imagePaths", image.path);
        });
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
        <ImagePicker
          images={images}
          onError={setError}
          onChange={(next) => {
            setImages(next);
            form.setValue(
              "imageUrls",
              next.map((image) => image.url),
              { shouldValidate: true },
            );
          }}
        />
        <FieldError message={form.formState.errors.imageUrls?.message} />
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
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {product ? "Save product" : "Add product"}
        </Button>
      </div>
    </form>
  );
}
