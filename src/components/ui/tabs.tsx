"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "flex gap-3",
        orientation === "horizontal" ? "flex-col" : "flex-row",
        className
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  "inline-flex w-fit flex-wrap items-center gap-1.5 rounded-2xl border border-white/90 bg-gradient-to-b from-[#EDF2FA] to-[#F5F8FE] p-1.5 text-[#475569] shadow-[inset_0_2px_4px_rgba(15,43,102,0.06),0_6px_16px_-8px_rgba(11,61,145,0.12)]",
  {
    variants: {
      variant: {
        default: "bg-white",
        tinted: "bg-[#F4F9FC]",
        line: "rounded-none border-0 border-b border-[#E2E8F0] bg-transparent p-0",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap text-[#475569] transition-all outline-none hover:bg-white/70 hover:text-[#0B57D0] focus-visible:ring-2 focus-visible:ring-[#0B57D0] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-gradient-to-b data-[state=active]:from-[#2563EB] data-[state=active]:to-[#0B57D0] data-[state=active]:text-white data-[state=active]:shadow-[0_8px_16px_-6px_rgba(11,87,208,0.5),inset_0_2px_3px_rgba(255,255,255,0.38),inset_0_-2px_5px_rgba(7,22,51,0.26)] [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 text-xs outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
