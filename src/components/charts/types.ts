export type Datum = Record<string, string | number>
export interface Series {
  /** The field in each datum. */
  key: string
  /** The name people read (legend, tooltip, table). */
  label: string
}
export interface ChartProps {
  data: readonly Datum[]
  /** The category field (month, plan, city). */
  x: string
  series: readonly Series[]
  /** Pixels; the space is reserved before the chart loads (no layout shift). */
  height?: number
  /** Formats values on the axis and in the tooltip. */
  format?: (value: number) => string
}
