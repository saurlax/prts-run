import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("prts-skeleton prts-loop", className)}
      {...props}
    />
  )
}

export { Skeleton }
