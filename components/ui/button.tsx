import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; isLoading?: boolean };

const styles: Record<Variant, string> = {
  primary: 'border border-transparent bg-[var(--app-accent)] text-[var(--app-accent-contrast)] hover:bg-[var(--app-accent-hover)]',
  secondary: 'border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-fg)] hover:bg-[var(--app-hover)]',
  danger: 'border border-transparent bg-[var(--app-danger)] text-[var(--app-danger-contrast)] hover:brightness-95',
  ghost: 'border border-transparent bg-transparent text-[var(--app-fg)] hover:bg-[var(--app-hover)]',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', isLoading = false, disabled, className = '', children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={[
        'inline-flex min-h-10 min-w-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5',
        'text-sm font-semibold leading-5 transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-accent)]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        '[&>svg]:h-[1.1em] [&>svg]:w-[1.1em] [&>svg]:shrink-0',
        styles[variant], className,
      ].join(' ')}
      {...props}
    >
      {isLoading ? (
        <>
          <span aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />
          <span>Procesando...</span>
        </>
      ) : children}
    </button>
  );
});
Button.displayName = 'Button';
export default Button;
