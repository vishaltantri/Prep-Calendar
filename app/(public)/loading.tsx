import { Skeleton } from "@/components/ui/card";

export default function PublicLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="mt-4 h-12 w-full max-w-xl" />
      <Skeleton className="mt-3 h-5 w-full max-w-lg" />
      <div className="mt-8 flex gap-3">
        <Skeleton className="h-11 w-36" />
        <Skeleton className="h-11 w-24" />
      </div>
    </div>
  );
}
