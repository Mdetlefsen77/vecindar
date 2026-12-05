export default function Loading() {
  return (
    <div role="status" className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-4 border-brand border-t-transparent motion-reduce:animate-none"
      />
      <span className="text-base text-gray-700">Cargando…</span>
    </div>
  );
}
