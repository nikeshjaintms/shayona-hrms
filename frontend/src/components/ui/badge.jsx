import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-primary/30 bg-accent text-accent-foreground',
        secondary: 'border-secondary/25 bg-secondary/10 text-secondary',
        magenta:
          'border-brand-magenta/25 bg-brand-magenta/10 text-brand-magenta',
        gold: 'border-brand-gold/40 bg-brand-gold/20 text-amber-800',
        outline: 'border-border bg-card text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}
