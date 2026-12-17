import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 [&>svg]:pointer-events-none [&>svg]:h-3 [&>svg]:w-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#0B2545] text-white",
        secondary: "border-[#E2E8F0] bg-[#F4F9FC] text-[#0B2545]",
        outline: "border-[#CBD5E1] bg-white text-[#0B2545]",
        success: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]",
        warning: "border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]",
        danger: "border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]",
        info: "border-[#BAE6FD] bg-[#E0F2FE] text-[#005F94]",
        destructive: "border-transparent bg-[#B91C1C] text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
