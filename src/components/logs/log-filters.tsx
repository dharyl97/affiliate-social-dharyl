import { Input, Select } from "@/components/ui/field";
import type { FacebookAccount, FacebookPage } from "@/types/database";

export function LogFilters({
  accounts,
  pages,
  values,
}: {
  accounts: Pick<FacebookAccount, "id" | "name">[];
  pages: Pick<FacebookPage, "id" | "name">[];
  values: { account?: string; page?: string; status?: string; from?: string; to?: string };
}) {
  return (
    <form className="mb-4 grid gap-3 md:grid-cols-5">
      <Select name="account" defaultValue={values.account ?? ""}>
        <option value="">All accounts</option>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name}
          </option>
        ))}
      </Select>
      <Select name="page" defaultValue={values.page ?? ""}>
        <option value="">All Pages</option>
        {pages.map((page) => (
          <option key={page.id} value={page.id}>
            {page.name}
          </option>
        ))}
      </Select>
      <Select name="status" defaultValue={values.status ?? ""}>
        <option value="">All statuses</option>
        <option value="completed">Completed</option>
        <option value="failed">Failed</option>
        <option value="manual_required">Manual required</option>
        <option value="pending">Pending</option>
      </Select>
      <Input type="date" name="from" defaultValue={values.from ?? ""} />
      <div className="flex gap-2">
        <Input type="date" name="to" defaultValue={values.to ?? ""} />
        <button className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white" type="submit">
          Filter
        </button>
      </div>
    </form>
  );
}
