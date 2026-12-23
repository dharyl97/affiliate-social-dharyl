import { ProductForm } from "@/components/products/product-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function NewProductPage() {
  return (
    <div>
      <PageHeader
        title="Add product"
        description="Add the Facebook content, image, and Shopee link. The link in the caption is what people tap."
      />
      <Card>
        <ProductForm />
      </Card>
    </div>
  );
}
