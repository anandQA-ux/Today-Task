import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DayStat } from '../lib/analytics';
import { Button, Card } from './ui';

const axis = { fill: 'var(--chart-text)', fontSize: 12 };
const tooltip = {
  contentStyle: { background: 'var(--chart-surface)', border: '1px solid var(--chart-grid)', borderRadius: 8, fontSize: 12 },
  cursor: { fill: 'var(--chart-grid)', opacity: 0.4 },
};

interface Series<T> {
  key: keyof T & string;
  name: string;
  color: string;
}

/** A bar chart card with a table view of the same numbers. */
export function ChartCard<T extends { label: string }>({
  title,
  rows,
  series,
  horizontal = false,
  className,
  format = String,
}: {
  title: string;
  rows: T[];
  series: Series<T>[];
  horizontal?: boolean;
  className?: string;
  /** How values appear in the tooltip and table; also marks them as large numbers. */
  format?: (value: number) => string;
}) {
  const money = format !== String;
  const compact = money ? (v: number) => new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(v) : undefined;
  const [table, setTable] = useState(false);
  const height = horizontal ? Math.max(160, rows.length * 40 + 40) : 240;
  return (
    <Card
      title={title}
      className={className}
      action={
        <Button variant="ghost" className="text-xs" aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? 'Chart' : 'Table'}
        </Button>
      }
    >
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">No data yet.</p>
      ) : table ? (
        <div className="max-h-60 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-1">Item</th>
                {series.map((s) => <th key={s.key} className="text-right">{s.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-1">{r.label}</td>
                  {series.map((s) => <td key={s.key} className="text-right tabular-nums">{format(r[s.key] as number)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={rows} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 4, right: 8, bottom: 0, left: horizontal ? 8 : money ? -8 : -24 }} barGap={2}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={horizontal} horizontal={!horizontal} />
            {horizontal ? (
              <>
                <XAxis type="number" tickFormatter={compact} allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="label" width={90} tick={axis} axisLine={false} tickLine={false} />
              </>
            ) : (
              <>
                <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} />
                <YAxis tickFormatter={compact} allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
              </>
            )}
            <Tooltip {...tooltip} formatter={(v) => format(Number(v))} />
            {series.length > 1 && <Legend itemSorter={null} wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: 'var(--chart-text)' }}>{v}</span>} />}
            {series.map((s) => (
              <Bar key={s.key} dataKey={(row: T) => row[s.key] as number} name={s.name} fill={s.color} maxBarSize={24} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

export const activitySeries: Series<DayStat>[] = [
  { key: 'completed', name: 'Completed', color: 'var(--series-1)' },
  { key: 'created', name: 'Added', color: 'var(--series-2)' },
];
