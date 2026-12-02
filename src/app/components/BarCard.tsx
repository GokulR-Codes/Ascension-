'use client';
// One bar chart card: single series (so no legend), the title names it, recessive grid, rounded data-ends, hover tooltip, and a table view
// (<details>) so the same numbers are available without the chart. Colours come from CSS variables (see styles/tokens.css).
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface BarDatum { label: string; value: number }
const TICK = { fill: '#8994AB', fontSize: 11 };
const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Tip({ active, payload, unit }: { active?: boolean; payload?: any[]; unit: string }) {
  if (!active || !payload?.length) return null; const p = payload[0].payload as BarDatum;
  return <div className="charttip"><div>{p.label}</div><strong>{fmtNum(p.value)} {unit}</strong></div>;
}
export default function BarCard({ title, data, unit, horizontal = false, hint, empty = 'Nothing recorded in this range yet.' }: { title: string; data: BarDatum[]; unit: string; horizontal?: boolean; hint?: string; empty?: string }) {
  const total = data.reduce((a, d) => a + d.value, 0); const max = data.reduce((m, d) => (d.value > m.value ? d : m), data[0] ?? { label: '', value: 0 });
  const summary = total <= 0 ? 'No data' : `${data.length} bars, total ${fmtNum(total)} ${unit}, highest ${max.label} at ${fmtNum(max.value)} ${unit}`;
  const height = horizontal ? Math.max(120, data.length * 38 + 20) : 220;
  return (
    <figure className="chartcard" aria-label={title}>
      <figcaption><h3>{title}</h3>{hint && <span className="muted">{hint}</span>}</figcaption>
      {total <= 0 ? <p className="muted">{empty}</p> : (
        <div role="img" aria-label={`${title}. ${summary}`} className="chartbox" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: horizontal ? 44 : 8, bottom: 0, left: horizontal ? 0 : -18 }} barCategoryGap={horizontal ? '28%' : '22%'}>
              <CartesianGrid stroke="#ffffff12" vertical={horizontal} horizontal={!horizontal} />
              {horizontal ? <XAxis type="number" hide /> : <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: '#ffffff1f' }} minTickGap={18} interval="preserveStartEnd" />}
              {horizontal ? <YAxis type="category" dataKey="label" tick={{ ...TICK, fill: '#c3c9d8', fontSize: 12 }} tickLine={false} axisLine={false} width={112} /> : <YAxis tick={TICK} tickLine={false} axisLine={false} allowDecimals={false} width={44} />}
              <Tooltip content={<Tip unit={unit} />} cursor={{ fill: '#ffffff0d' }} isAnimationActive={false} />
              <Bar dataKey="value" fill="var(--series-1)" radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={horizontal ? 22 : 28} isAnimationActive={false}>
                {horizontal && <LabelList dataKey="value" position="right" formatter={(v: any) => fmtNum(Number(v))} fill="#F4F6FF" fontSize={12} />}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {total > 0 && <details className="charttable"><summary>Table view</summary>
        <table><thead><tr><th scope="col">{horizontal ? 'Name' : 'Period'}</th><th scope="col">{unit}</th></tr></thead><tbody>{data.map(d => <tr key={d.label}><th scope="row">{d.label}</th><td>{fmtNum(d.value)}</td></tr>)}</tbody></table>
      </details>}
    </figure>
  );
}
