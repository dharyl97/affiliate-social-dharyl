import { ProductForm } from "@/components/products/product-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function NewProductPage() {
  return (
    <div>
      <PageHeader title="Add product" description="Upload an image to Supabase Storage or leave it empty." />
      <Card>
        <ProductForm />
      </Card>
    </div>
  );
}
