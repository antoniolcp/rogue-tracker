import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip } from './ChartTooltip'

/** Downs (eixo esquerdo) + damage (eixo escondido) por jogo. data: [{ i, label, downs, damage }] */
export default function TrendChart({ data }) {
  return (
    <ResponsiveContainer>
      <AreaChart data={data} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gDowns" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--accent)', stopOpacity: 0.4 }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent)', stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient id="gDmg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--accent-2)', stopOpacity: 0.3 }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent-2)', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="i" tick={{ fill: '#5c647a', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis yAxisId="d" tick={{ fill: '#5c647a', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis yAxisId="dmg" orientation="right" hide />
        <Tooltip content={<ChartTooltip />} labelFormatter={(_, p) => p?.[0]?.payload?.label} />
        <Area yAxisId="dmg" type="monotone" dataKey="damage" name="Damage" stroke="var(--accent-2)" fill="url(#gDmg)" strokeWidth={2} />
        <Area yAxisId="d" type="monotone" dataKey="downs" name="Downs" stroke="var(--accent)" fill="url(#gDowns)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
