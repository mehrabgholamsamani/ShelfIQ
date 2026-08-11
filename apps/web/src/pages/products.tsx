import { useQuery } from "@tanstack/react-query";
import { Box, Search } from "lucide-react";
import { useState } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "../components/ui";
import { api } from "../lib/api";

export function ProductsPage() {
  const [search, setSearch] = useState("");
  const products = useQuery({ queryKey: ["products"], queryFn: api.products });
  if (products.isLoading)
    return <LoadingState label="Loading product catalog…" />;
  if (products.error)
    return (
      <ErrorState
        message={products.error.message}
        retry={() => void products.refetch()}
      />
    );
  const filtered =
    products.data?.filter((product) =>
      `${product.name} ${product.brand} ${product.sku}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) ?? [];
  return (
    <>
      <PageHeader
        title="Products"
        action={
          <span className="rounded-full bg-pine-50 px-3 py-1.5 text-[11px] font-semibold text-pine-700 ring-1 ring-inset ring-pine-600/10">
            {products.data?.length ?? 0} active SKUs
          </span>
        }
      />
      <label className="card-flat mb-7 block max-w-md p-2">
        <span className="sr-only">Search products</span>
        <span className="relative block">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            className="control border-0 bg-transparent pl-9 shadow-none"
            placeholder="Search product, brand or SKU"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </span>
      </label>
      {!filtered.length ? (
        <EmptyState
          title="No products found"
          message="Try a different search term."
        />
      ) : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>SKU</th>
                <th>Category</th>
                <th>Pack size</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => (
                <tr key={product.id}>
                  <td>
                    <span className="flex items-center gap-3">
                      <span
                        className={`grid h-9 w-9 place-items-center rounded-xl ${product.brand === "NorthPeak" ? "bg-pine-100 text-pine-700 ring-1 ring-inset ring-pine-600/10" : "bg-slate-100 text-slate-500"}`}
                      >
                        <Box className="h-4 w-4" />
                      </span>
                      <strong className="text-ink">{product.name}</strong>
                    </span>
                  </td>
                  <td>{product.brand}</td>
                  <td className="font-mono text-xs">{product.sku}</td>
                  <td>{product.category}</td>
                  <td>{product.sizeMl} ml</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
