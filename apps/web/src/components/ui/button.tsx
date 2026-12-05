import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        stage: 'border border-stage-border text-stage-foreground hover:bg-stage-accent aria-pressed:bg-stage-accent',
      },
      size: {
        default: 'min-h-10 px-4 py-2',
        sm: 'min-h-8 gap-1.5 px-2.5 py-1',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, asChild = false, type, ...props }:
  ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : 'button'
  return <Component
    data-slot="button"
    data-variant={variant ?? 'default'}
    data-size={size ?? 'default'}
    className={cn(buttonVariants({ variant, size, className }))}
    type={asChild ? undefined : type ?? 'button'}
    {...props}
  />
}
