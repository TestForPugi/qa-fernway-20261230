// Pugi charts kit: charts only where there is real data (stats, dashboards, apps).
// The chart library loads after the page (lazy), its space is reserved first (no layout shift),
// colours come from the palette and animation from the motion tokens, and every chart carries a
// data table for screen readers. Catalogue: src/components/fx/CATALOG.md.
import { lazy, Suspense, useId, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "@/components/fx/motion"
import { useChartPalette } from "./palette"
import type { ChartProps, Datum, Series } from "./types"

export type { ChartProps, Datum, Series } from "./types"
export { useChartPalette, readChartPalette } from "./palette"

const AreaTrendLazy = lazy(() => import("./recharts-impl").then((m) => ({ default: m.AreaTrendImpl })))
const BarCompareLazy = lazy(() => import("./recharts-impl").then((m) => ({ default: m.BarCompareImpl })))
const LineCompareLazy = lazy(() => import("./recharts-impl").then((m) => ({ default: m.LineCompareImpl })))
const DonutShareLazy = lazy(() => import("./recharts-impl").then((m) => ({ default: m.DonutShareImpl })))
const RadialGaugeLazy = lazy(() => import("./recharts-impl").then((m) => ({ default: m.RadialGaugeImpl })))

function Reserve({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div style={{ height }} className="w-full">
      <Suspense fallback={<div aria-hidden="true" className="h-full w-full animate-pulse rounded-lg bg-muted/50 motion-reduce:animate-none" />}>{children}</Suspense>
    </div>
  )
}

/** A data table only screen readers see: the chart's facts in words. */
function DataTable({ data, x, series, format, caption }: { data: readonly Datum[]; x: string; series: readonly Series[]; format?: (v: number) => string; caption: string }) {
  const show = (v: string | number | undefined) => (typeof v === "number" && format ? format(v) : String(v ?? ""))
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{x}</th>
          {series.map((s) => (
            <th key={s.key} scope="col">{s.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((d, i) => (
          <tr key={i}>
            <th scope="row">{show(d[x])}</th>
            {series.map((s) => (
              <td key={s.key}>{show(d[s.key])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The frame every chart sits in: title, one-line takeaway, legend, and the hidden table. */
export function ChartCard({ title, takeaway, children, className, legend }: { title: string; takeaway?: string; children: ReactNode; className?: string; legend?: readonly Series[] }) {
  const p = useChartPalette()
  return (
    <figure className={cn("rounded-2xl border border-border bg-card p-5 text-card-foreground md:p-6", className)}>
      <figcaption className="mb-4">
        <div className="font-display text-lg leading-tight">{title}</div>
        {takeaway ? <p className="mt-1 text-sm text-muted-foreground">{takeaway}</p> : null}
      </figcaption>
      {children}
      {legend && legend.length > 1 ? (
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {legend.map((s, i) => (
            <li key={s.key} className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: p.series[i % p.series.length] }} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
    </figure>
  )
}

/** Growth over time (revenue, visitors, bookings). */
export function AreaTrend(props: ChartProps & { caption?: string }) {
  const h = props.height ?? 280
  return (
    <>
      <Reserve height={h}>
        <AreaTrendLazy {...props} height={h} />
      </Reserve>
      <DataTable {...props} caption={props.caption ?? props.series.map((s) => s.label).join(", ")} />
    </>
  )
}

/** Compare categories (plans, cities, months side by side); `stacked` for parts of a whole. */
export function BarCompare(props: ChartProps & { stacked?: boolean; caption?: string }) {
  const h = props.height ?? 280
  return (
    <>
      <Reserve height={h}>
        <BarCompareLazy {...props} height={h} />
      </Reserve>
      <DataTable {...props} caption={props.caption ?? props.series.map((s) => s.label).join(", ")} />
    </>
  )
}

/** Two or three lines over time (this year vs last, us vs the market). */
export function LineCompare(props: ChartProps & { caption?: string }) {
  const h = props.height ?? 280
  return (
    <>
      <Reserve height={h}>
        <LineCompareLazy {...props} height={h} />
      </Reserve>
      <DataTable {...props} caption={props.caption ?? props.series.map((s) => s.label).join(", ")} />
    </>
  )
}

/** Shares of a whole, at most 5 slices (where the money goes, traffic sources). */
export function DonutShare(props: ChartProps & { caption?: string; center?: ReactNode }) {
  const h = props.height ?? 260
  return (
    <div className="relative">
      <Reserve height={h}>
        <DonutShareLazy {...props} height={h} />
      </Reserve>
      {props.center ? <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center">{props.center}</div> : null}
      <DataTable {...props} caption={props.caption ?? props.series.map((s) => s.label).join(", ")} />
    </div>
  )
}

/** One value against a goal (capacity booked, funds raised, a score). */
export function RadialGauge({ value, max = 100, label, height = 220 }: { value: number; max?: number; label: ReactNode; height?: number }) {
  return (
    <div className="relative" role="img" aria-label={`${typeof label === "string" ? label + ": " : ""}${value} of ${max}`}>
      <Reserve height={height}>
        <RadialGaugeLazy value={value} max={max} height={height} />
      </Reserve>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center">{label}</div>
    </div>
  )
}

/** A tiny trend line for a stat tile; plain SVG (no chart library), wipes in once. */
export function Sparkline({ values, className, label, height = 40 }: { values: readonly number[]; className?: string; label: string; height?: number }) {
  const t = useMotionTokens()
  const p = useChartPalette()
  const id = useId().replace(/:/g, "")
  const w = 120
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className={cn("w-full", className)} style={{ height }} role="img" aria-label={label} preserveAspectRatio="none">
      <defs>
        <clipPath id={`fx-spark-${id}`}>
          <rect
            width={w}
            height={height}
            style={t.reduced ? undefined : { transformOrigin: "0 0", transformBox: "fill-box", animation: `fx-spark ${t.slow * 1.4}s cubic-bezier(${t.ease.join(",")}) both` }}
          />
        </clipPath>
      </defs>
      <path
        d={`M${pts.join(" L")}`}
        fill="none"
        stroke={p.series[0]}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        clipPath={`url(#fx-spark-${id})`}
      />
      <style>{"@keyframes fx-spark{from{transform:scaleX(0)}to{transform:scaleX(1)}}"}</style>
    </svg>
  )
}
