import type { LucideIcon } from 'lucide-react';
import { Card } from './ui';

export function StatTile({ icon: Icon, label, value, hint, tint }: { icon: LucideIcon; label: string; value: string | number; hint?: string; tint: string }) {
  return (
    <Card className="p-3.5!">
      <span className={`inline-flex rounded-2xl p-2 ${tint}`}><Icon className="size-5" /></span>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-xl font-bold wrap-break-word tabular-nums">{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}
