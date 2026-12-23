"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveProductAction } from "@/app/actions/products";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/field";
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
      originalPrice: product?.original_price?.toString() ?? "",
      discountedPrice: product?.discounted_price?.toString() ?? "",
      category: product?.category ?? "",
      status: product?.status ?? "active",
    },
  });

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
    form.setValue("imageUrl", json.url);
  }

  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        setError(undefined);
        const data = new FormData();
        if (product?.id) data.set("id", product.id);
        data.set("name", values.name);
        data.set("description", values.description ?? "");
        data.set("affiliateUrl", values.affiliateUrl);
        data.set("imageUrl", imageUrl);
        data.set("imagePath", imagePath);
        data.set("originalPrice", values.originalPrice ?? "");
        data.set("discountedPrice", values.discountedPrice ?? "");
        data.set("category", values.category ?? "");
        data.set("status", values.status);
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
        <Label>Product name</Label>
        <Input {...form.register("name")} />
        <FieldError message={form.formState.errors.name?.message} />
      </div>
      <div>
        <Label>Category</Label>
        <Input {...form.register("category")} />
      </div>
      <div className="md:col-span-2">
        <Label>Description</Label>
        <Textarea {...form.register("description")} />
      </div>
      <div className="md:col-span-2">
        <Label>Shopee affiliate URL</Label>
        <Input {...form.register("affiliateUrl")} />
        <FieldError message={form.formState.errors.affiliateUrl?.message} />
      </div>
      <div>
        <Label>Original price</Label>
        <Input type="number" step="0.01" {...form.register("originalPrice")} />
      </div>
      <div>
        <Label>Discounted price</Label>
        <Input type="number" step="0.01" {...form.register("discountedPrice")} />
      </div>
      <div>
        <Label>Status</Label>
        <Select {...form.register("status")}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </Select>
      </div>
      <div>
        <Label>Product image</Label>
        <Input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="mt-3 h-28 w-28 rounded-xl object-cover" />
        ) : null}
      </div>
      {error ? <p className="md:col-span-2 text-sm text-red-600">{error}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {product ? "Save product" : "Add product"}
        </Button>
      </div>
    </form>
  );
}
