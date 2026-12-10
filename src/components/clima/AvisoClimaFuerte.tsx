export function AvisoClimaFuerte({
  aviso,
}: {
  aviso: { icono: string; titulo: string; consejo: string };
}) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 min-h-[60px]"
    >
      <span aria-hidden="true" className="text-3xl leading-none">
        {aviso.icono}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-lg font-bold leading-snug">
          {aviso.titulo}
        </span>
        <span className="block text-base text-amber-800">{aviso.consejo}</span>
      </span>
    </div>
  );
}
