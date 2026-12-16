import Link from "next/link";

export const Tile = ({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) => {
  const body = (
    <>
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="mt-0.5 text-xl font-semibold tabular-nums">{value}</div>
      {note && <div className="mt-0.5 text-xs text-zinc-500">{note}</div>}
    </>
  );
  const box = "rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5";
  return href ? <Link href={href} className={`${box} hover:border-zinc-600`}>{body}</Link> : <div className={box}>{body}</div>;
};
