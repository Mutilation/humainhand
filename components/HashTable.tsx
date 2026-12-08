import { Hash, formatUtc } from "@/components/Hash";

type E = { seq: number; created_at: string; content_hash: string; prev_hash: string; chain_hash: string };

export function HashTable({ entries }: { entries: E[] }) {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  return (
    <div className="hash-table overflow-x-auto rounded-md border border-black/10 dark:border-white/15">
      <table className="w-full text-left text-xs">
        <thead className="bg-black/5 dark:bg-white/10">
          <tr>
            <th className="px-2 py-1.5">#</th>
            <th className="px-2 py-1.5">Logged (UTC)</th>
            <th className="px-2 py-1.5">Content hash</th>
            <th className="px-2 py-1.5">Prev hash</th>
            <th className="px-2 py-1.5">Chain hash</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((e) => (
            <tr key={e.seq} className="border-t border-black/10 align-top dark:border-white/15">
              <td className="px-2 py-1.5 font-mono">{e.seq}</td>
              <td className="px-2 py-1.5 font-mono whitespace-nowrap">{formatUtc(e.created_at)}</td>
              <td className="px-2 py-1.5"><Hash value={e.content_hash} /></td>
              <td className="px-2 py-1.5"><Hash value={e.prev_hash} /></td>
              <td className="px-2 py-1.5"><Hash value={e.chain_hash} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
