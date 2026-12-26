import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-transparent text-xs font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-[#0B57D0]/30 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#0B57D0] text-white hover:bg-[#0947AD]",
        cta: "bg-[#0B57D0] text-white font-semibold hover:bg-[#0947AD]",
        royal: "bg-[#0B57D0] text-white hover:bg-[#0947AD]",
        outline:
          "border-slate-200 bg-white text-slate-700 hover:bg-[#F8FAFC] hover:border-[#0B57D0]/40 hover:text-[#0B57D0]",
        secondary:
          "bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-[#EBF2FF] hover:text-[#0B57D0]",
        ghost: "text-slate-700 hover:bg-slate-100",
        destructive:
          "bg-rose-600 text-white hover:bg-rose-700",
        destructiveSoft:
          "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100/80",
        link: "text-[#0B57D0] underline-offset-4 hover:underline hover:text-[#0947AD]",
      },
      size: {
        default: "h-9 px-3.5 py-2",
        xs: "h-7 rounded-lg px-2.5 text-[11px]",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-5 text-sm",
        icon: "h-9 w-9",
        "icon-xs": "h-7 w-7 rounded-lg",
        "icon-sm": "h-8 w-8 rounded-lg",
        "icon-lg": "h-11 w-11 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
