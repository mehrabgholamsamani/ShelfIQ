import { useMutation, useQuery } from "@tanstack/react-query";
import { Camera, ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorState, PageHeader } from "../components/ui";
import { api } from "../lib/api";

export function AnalyzePage() {
  const navigate = useNavigate();
  const stores = useQuery({
    queryKey: ["stores", "upload"],
    queryFn: () => api.stores({}),
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: api.categories,
  });
  const [storeId, setStoreId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [image, setImage] = useState<File>();
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!image) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  const upload = useMutation({
    mutationFn: api.createScan,
    onSuccess: (result) => void navigate(`/scans/${result.scanId}`),
  });
  if (stores.error || categories.error)
    return (
      <ErrorState
        message={
          (stores.error ?? categories.error)?.message ??
          "Could not load upload options."
        }
      />
    );
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (image && storeId && categoryId)
      upload.mutate({ storeId, categoryId, image });
  };
  return (
    <>
      <PageHeader title="Analyze a shelf" />
      <div className="mx-auto max-w-3xl">
        <form onSubmit={submit} className="card p-6 md:p-8 lg:p-10">
          <div className="grid gap-5 sm:grid-cols-2">
            <label>
              <span className="label">Store</span>
              <select
                className="control"
                required
                value={storeId}
                onChange={(event) => setStoreId(event.target.value)}
              >
                <option value="">Select store</option>
                {stores.data?.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Category</span>
              <select
                className="control"
                required
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                <option value="">Select category</option>
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-5 block">
            <span className="label">Shelf image</span>
            <span className="pressable flex min-h-72 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[1.15rem] border border-dashed border-slate-300 bg-slate-50/80 transition duration-200 hover:border-pine-400 hover:bg-pine-50/50">
              {preview ? (
                <img
                  src={preview}
                  className="status-confirmation max-h-96 w-full object-contain"
                  alt="Selected shelf preview"
                />
              ) : (
                <>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-pine-50 text-pine-700 ring-1 ring-inset ring-pine-600/10">
                    <ImagePlus className="h-6 w-6" />
                  </span>
                  <strong className="mt-3 text-sm">
                    Choose a JPEG, PNG or WebP image
                  </strong>
                  <small className="mt-1 text-slate-500">Maximum 8 MB</small>
                </>
              )}
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                onChange={(event) => setImage(event.target.files?.[0])}
              />
            </span>
          </label>
          {upload.error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
            >
              {upload.error.message}
            </p>
          )}
          <button
            disabled={!image || !storeId || !categoryId || upload.isPending}
            className="action-primary mt-6 w-full px-5"
          >
            <Camera className="h-4 w-4" />
            {upload.isPending ? "Uploading…" : "Analyze Shelf"}
          </button>
        </form>
      </div>
    </>
  );
}
