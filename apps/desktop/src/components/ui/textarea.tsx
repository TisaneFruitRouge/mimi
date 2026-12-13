import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-[10px] bg-background px-3 py-2 text-[15px] shadow-[var(--shadow-input)] transition-[color,box-shadow] outline-none placeholder:text-faint focus-visible:shadow-[0_0_0_1px_var(--ring)] focus-visible:ring-[4px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
