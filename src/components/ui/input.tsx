import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-10 w-full min-w-0 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs text-[#0B2545] transition-colors outline-none file:border-0 file:bg-transparent file:text-xs file:font-semibold file:text-[#0B2545] placeholder:text-[#64748B] focus-visible:border-[#0077B6] focus-visible:ring-2 focus-visible:ring-[#0077B6]/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60 aria-invalid:border-[#B91C1C]",
        className
      )}
      {...props}
    />
  );
}

export { Input };
