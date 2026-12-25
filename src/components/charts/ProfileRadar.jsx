import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ChartTooltip } from './ChartTooltip'

/** Radar normalizado (0–100). series: [{ key, name, color, fillOpacity? }] */
export default function ProfileRadar({ data, series }) {
  return (
    <ResponsiveContainer>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="rgba(255,255,255,0.08)" />
        <PolarAngleAxis dataKey="label" tick={{ fill: '#8c94a8', fontSize: 11 }} />
        {series.map((s) => (
          <Radar
            key={s.key}
            name={s.name}
            dataKey={s.key}
            stroke={s.color}
            fill={s.color}
            fillOpacity={s.fillOpacity ?? 0.25}
            strokeWidth={s.strokeWidth ?? 2}
          />
        ))}
        <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
      </RadarChart>
    </ResponsiveContainer>
  )
}
