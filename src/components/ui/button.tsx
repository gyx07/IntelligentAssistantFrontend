import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'


const buttonVariants = cva(
  'inline-flex min-h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--accent)_36%,transparent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-bg)] disabled:pointer-events-none disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'border border-transparent bg-[var(--accent)] text-white shadow-[0_8px_24px_color-mix(in_srgb,var(--accent)_22%,transparent)] hover:bg-[var(--accent-strong)] active:translate-y-px',
        destructive:
          'border border-transparent bg-[var(--danger)] text-white hover:brightness-95 active:translate-y-px',
        outline:
          'border border-[var(--line)] bg-[var(--surface-strong)] text-[var(--text)] shadow-[var(--shadow-sm)] hover:border-[color-mix(in_srgb,var(--accent)_42%,var(--line))] hover:bg-[var(--accent-soft)]',
        secondary:
          'border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--text)] hover:bg-[var(--surface-strong)]',
        ghost:
          'border border-transparent text-[var(--text-soft)] hover:bg-[var(--surface-soft)] hover:text-[var(--text)]',
        link: 'min-h-0 px-0 text-[var(--accent)] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10',
        sm: 'h-8 min-h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 px-6',
        icon: 'size-10 min-h-10 px-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({
    className,
    variant,
    size,
    asChild = false,
    loading = false,
    disabled,
    children,
    ...props
  }, ref) => {
    const Component = asChild ? Slot : 'button'
    return (
      <Component
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={asChild ? undefined : disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {children}
      </Component>
    )
  },
)
Button.displayName = 'Button'

export { buttonVariants }
