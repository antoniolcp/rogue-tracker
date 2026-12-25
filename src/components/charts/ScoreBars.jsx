import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip } from './ChartTooltip'

/** Barras verticais; a primeira em destaque. */
export default function ScoreBars({ data, dataKey, nameKey = 'name', name }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} margin={{ top: 8, right: 0, left: -24, bottom: 0 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey={nameKey} tick={{ fill: '#8c94a8', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
        <YAxis tick={{ fill: '#5c647a', fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={<ChartTooltip formatter={(v) => v.toFixed(1)} />} />
        <Bar dataKey={dataKey} name={name} radius={[6, 6, 0, 0]} maxBarSize={42}>
          {data.map((_, i) => (
            <Cell key={i} fill={i === 0 ? 'var(--accent)' : 'color-mix(in oklab, var(--accent) 35%, transparent)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
