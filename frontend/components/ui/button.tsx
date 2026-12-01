import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  {
    variants: {
      variant: {
        default:
          "bg-[hsl(var(--surface-0))] text-[hsl(var(--accent))] shadow-[var(--shadow-neu-flat)] border border-white/40 hover:shadow-[var(--shadow-xl)] active:shadow-[var(--shadow-neu-pressed)]",
        destructive:
          "bg-[hsl(var(--surface-0))] text-[hsl(var(--bear))] shadow-[var(--shadow-neu-flat)] border border-white/40 hover:shadow-[var(--shadow-xl)]",
        outline:
          "bg-[hsl(var(--surface-0))] text-[hsl(var(--foreground))] shadow-[var(--shadow-neu-sm)] border border-white/50 hover:shadow-[var(--shadow-neu-flat)]",
        secondary:
          "bg-[hsl(var(--surface-1))] text-[hsl(var(--foreground))] shadow-[var(--shadow-neu-sm)] border border-white/40 hover:shadow-[var(--shadow-neu-flat)]",
        ghost:
          "text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] hover:bg-[rgba(0,0,0,0.05)] shadow-none border-none",
        link:
          "text-[hsl(var(--accent))] underline-offset-4 hover:underline shadow-none border-none",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3",
        lg: "h-11 rounded-xl px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
