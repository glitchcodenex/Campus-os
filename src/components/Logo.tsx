import { cx } from './ui'

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <rect x="0.5" y="0.5" width="39" height="39" rx="10" fill="var(--color-surface-2)" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="10" fill="none" stroke="var(--color-line-strong)" />
      <path d="M13 12h14M13 28h14M13 12v16" stroke="var(--color-fg)" strokeWidth="2.5" strokeLinecap="square" />
      <path d="M24 20h4M26 18v4" stroke="var(--color-accent)" strokeWidth="2" strokeLinecap="square" />
    </svg>
  )
}

export function Logo({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={compact ? 28 : 32} />
      <span className={cx('font-semibold tracking-tight', compact ? 'text-sm' : 'text-base')}>
        CAMPUS<span className="text-accent">//</span>OS
      </span>
    </span>
  )
}
