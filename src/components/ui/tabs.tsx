"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { type VariantProps, cva } from "class-variance-authority"
import { cn } from "cn"

function Tabs({ className, orientation = "horizontal", ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" data-orientation={orientation} orientation={orientation}
    className={cn("group/tabs flex flex-col gap-2 data-vertical:flex-row", className)} {...props} />
}

const tabsListVariants = cva(
  "relative inline-flex w-fit items-stretch border-b border-line-2 text-muted-foreground group-data-vertical/tabs:flex-col group-data-vertical/tabs:border-r group-data-vertical/tabs:border-b-0",
  { variants: { variant: { default: "", line: "gap-1" } }, defaultVariants: { variant: "default" } }
)

function TabsList({ className, variant = "default", children, ...props }: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List data-slot="tabs-list" data-variant={variant} className={cn(tabsListVariants({ variant }), className)} {...props}>
      {children}
      <TabsPrimitive.Indicator className="prts-indicator group-data-vertical/tabs:hidden" aria-hidden />
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return <TabsPrimitive.Tab data-slot="tabs-trigger"
    className={cn("relative inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 px-2 font-display text-xs font-semibold tracking-[.12em] whitespace-nowrap text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-2px] disabled:opacity-50 data-active:bg-surface-2 data-active:text-foreground max-sm:min-h-11", className)}
    {...props} />
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("flex-1 text-sm focus-visible:outline-offset-[-2px]", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
