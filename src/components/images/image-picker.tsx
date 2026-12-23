"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { MAX_POST_IMAGES } from "@/lib/images";

export type PickedImage = {
  url: string;
  path: string;
};

export function ImagePicker({
  images,
  onChange,
  onError,
}: {
  images: PickedImage[];
  onChange: (images: PickedImage[]) => void;
  onError: (message: string) => void;
}) {
  const [uploading, setUploading] = useState(false);

  async function uploadFiles(files: FileList) {
    const remaining = MAX_POST_IMAGES - images.length;
    const selected = Array.from(files).slice(0, remaining);
    if (selected.length === 0) {
      onError(`You can upload up to ${MAX_POST_IMAGES} images.`);
      return;
    }

    setUploading(true);
    const uploaded: PickedImage[] = [];

    for (const file of selected) {
      const data = new FormData();
      data.set("file", file);
      const response = await fetch("/api/products/upload", { method: "POST", body: data });
      const json = (await response.json()) as { error?: string; url?: string; path?: string };
      if (!response.ok || !json.url || !json.path) {
        if (uploaded.length > 0) onChange([...images, ...uploaded]);
        setUploading(false);
        onError(json.error ?? "Upload failed");
        return;
      }
      uploaded.push({ url: json.url, path: json.path });
    }

    onChange([...images, ...uploaded]);
    setUploading(false);
  }

  return (
    <div>
      <Label>Images</Label>
      <Input
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif"
        disabled={uploading || images.length >= MAX_POST_IMAGES}
        onChange={(event) => {
          const files = event.target.files;
          if (files && files.length > 0) void uploadFiles(files);
          event.target.value = "";
        }}
      />
      <p className="mt-1 text-xs text-zinc-500">
        Select two or more images if you want a multi-photo Facebook post. Up to {MAX_POST_IMAGES} images.
      </p>
      {uploading ? <p className="mt-2 text-sm text-zinc-500">Uploading images...</p> : null}
      {images.length > 0 ? (
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
          {images.map((image) => (
            <div key={image.url} className="rounded-xl border border-zinc-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt="" className="h-28 w-full rounded-lg object-cover" />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-2 w-full"
                onClick={() => onChange(images.filter((item) => item.url !== image.url))}
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
