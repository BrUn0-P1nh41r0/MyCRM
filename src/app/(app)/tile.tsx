export const Tile = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
    <div className="text-xs text-zinc-500">{label}</div>
    <div className="mt-0.5 text-xl font-semibold tabular-nums">{value}</div>
    {note && <div className="mt-0.5 text-xs text-zinc-500">{note}</div>}
  </div>
);
