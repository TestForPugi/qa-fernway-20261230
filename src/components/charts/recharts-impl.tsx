// Recharts behind the chart wrappers; loaded lazily (charts/index.tsx), never in the first chunk.
import { useId } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { useMotionTokens } from "@/components/fx/motion"
import { useChartPalette, type ChartPalette } from "./palette"
import type { ChartProps, Datum } from "./types"

function useAnim() {
  const t = useMotionTokens()
  return { isAnimationActive: !t.reduced, animationDuration: Math.round(t.slow * 1000), animationEasing: "ease-out" as const }
}

function tooltip(p: ChartPalette, format?: (v: number) => string) {
  return (
    <Tooltip
      cursor={{ fill: p.grid, opacity: 0.4, stroke: p.grid }}
      contentStyle={{ background: p.surface, border: `1px solid ${p.grid}`, borderRadius: 10, color: p.ink, fontSize: 13 }}
      labelStyle={{ color: p.axis }}
      formatter={(value) => (format && typeof value === "number" ? format(value) : String(value))}
    />
  )
}

function axes(p: ChartPalette, x: string, format?: (v: number) => string) {
  const tick = { fill: p.axis, fontSize: 12 }
  return [
    <CartesianGrid key="g" vertical={false} stroke={p.grid} strokeDasharray="3 4" />,
    <XAxis key="x" dataKey={x} tick={tick} tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />,
    <YAxis key="y" tick={tick} tickLine={false} axisLine={false} width={44} tickFormatter={format ? (v: number) => format(v) : undefined} />,
  ]
}

export function AreaTrendImpl({ data, x, series, height = 280, format }: ChartProps) {
  const p = useChartPalette()
  const anim = useAnim()
  // One id per chart: two area charts on a page would otherwise share `fx-area-<key>` and the
  // second would paint with the first one's gradient. useId's colons/guillemets are stripped for url(#…);
  // the series is named by its index, so keys that differ only in punctuation keep their own gradient.
  const uid = useId().replace(/[^A-Za-z0-9_-]/g, "")
  const grad = (i: number) => `fx-area-${uid}-${i}`
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data as Datum[]} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={grad(i)} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={p.series[i % p.series.length]} stopOpacity={0.35} />
              <stop offset="100%" stopColor={p.series[i % p.series.length]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {axes(p, x, format)}
        {tooltip(p, format)}
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={p.series[i % p.series.length]} strokeWidth={2} fill={`url(#${grad(i)})`} {...anim} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function BarCompareImpl({ data, x, series, height = 280, format, stacked = false }: ChartProps & { stacked?: boolean }) {
  const p = useChartPalette()
  const anim = useAnim()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data as Datum[]} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
        {axes(p, x, format)}
        {tooltip(p, format)}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={p.series[i % p.series.length]} radius={stacked ? 0 : [6, 6, 0, 0]} stackId={stacked ? "s" : undefined} maxBarSize={44} {...anim} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function LineCompareImpl({ data, x, series, height = 280, format }: ChartProps) {
  const p = useChartPalette()
  const anim = useAnim()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data as Datum[]} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {axes(p, x, format)}
        {tooltip(p, format)}
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={p.series[i % p.series.length]} strokeWidth={2.25} dot={false} activeDot={{ r: 4 }} {...anim} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

export function DonutShareImpl({ data, x, series, height = 260, format }: ChartProps) {
  const p = useChartPalette()
  const anim = useAnim()
  const key = series[0]?.key ?? "value"
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        {tooltip(p, format)}
        <Pie data={data as Datum[]} dataKey={key} nameKey={x} innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke={p.surface} strokeWidth={2} {...anim}>
          {data.map((_, i) => (
            <Cell key={i} fill={p.series[i % p.series.length]} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  )
}

export function RadialGaugeImpl({ value, max = 100, height = 220 }: { value: number; max?: number; height?: number }) {
  const p = useChartPalette()
  const anim = useAnim()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadialBarChart data={[{ value }]} innerRadius="72%" outerRadius="100%" startAngle={220} endAngle={-40}>
        <PolarAngleAxis type="number" domain={[0, max]} tick={false} axisLine={false} />
        <RadialBar dataKey="value" cornerRadius={12} fill={p.series[0]} background={{ fill: p.grid }} {...anim} />
      </RadialBarChart>
    </ResponsiveContainer>
  )
}
