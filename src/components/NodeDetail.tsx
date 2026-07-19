'use client';

import { TYPE_COLORS } from '@/components/NodeCard';
import type { GraphNode } from '@/types/graph';

interface NodeDetailProps {
  node: GraphNode | null;
  onClose: () => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function NodeDetail({ node, onClose }: NodeDetailProps) {
  if (!node) return null;
  const color = TYPE_COLORS[node.type];

  return (
    <div className="relative mx-4 mb-2 rounded-md border border-[#333] bg-[#111] p-3">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-2 right-2 leading-none text-[#666] transition-colors hover:text-white"
      >
        ×
      </button>
      <div className="pr-5 font-bold text-[14px] text-white">{node.label}</div>
      <span
        className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px]"
        style={{ backgroundColor: `${color}26`, color }}
      >
        {node.type}
      </span>
      <div className="mt-2 text-[#999] text-[11px]">Owner: {node.owner}</div>
      <div className="text-[#999] text-[11px]">
        Last updated: {formatDate(node.last_updated)}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {node.tags.map((tag) => (
          <span
            key={tag}
            className="rounded border px-1.5 py-0.5 text-[10px]"
            style={{ borderColor: `${color}66`, color }}
          >
            {tag}
          </span>
        ))}
      </div>
      {node.schema && (
        <table className="mt-2 w-full border border-[#222] bg-[#1a1a1a] font-mono text-[10px]">
          <tbody>
            {node.schema.map((col) => (
              <tr
                key={col.column}
                className="border-[#222] border-b last:border-b-0"
              >
                <td className="px-2 py-1 text-white">{col.column}</td>
                <td className="px-2 py-1 text-[#888]">{col.type}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
