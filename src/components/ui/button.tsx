import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-transparent text-xs font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[#0B2545] text-white hover:bg-[#0A4D7C]",
        cta: "bg-[#00B4D8] text-[#0B2545] font-bold hover:bg-[#22C6E5]",
        royal: "bg-[#0077B6] text-white hover:bg-[#005F94]",
        outline:
          "border-[#CBD5E1] bg-white text-[#0B2545] hover:bg-[#F4F9FC] hover:border-[#0077B6]",
        secondary:
          "bg-[#F4F9FC] text-[#0B2545] border-[#E2E8F0] hover:bg-[#E8F2F8]",
        ghost: "text-[#0B2545] hover:bg-[#F4F9FC]",
        destructive:
          "bg-[#B91C1C] text-white hover:bg-[#991B1B]",
        destructiveSoft:
          "border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]/70",
        link: "text-[#0077B6] underline-offset-4 hover:underline hover:text-[#005F94]",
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
