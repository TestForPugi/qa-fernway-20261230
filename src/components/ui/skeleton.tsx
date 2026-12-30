import { cn } from "@/lib/utils"

/** Loading placeholder. Use it while data is in flight instead of an empty screen. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} {...props} />
}

export { Skeleton }
