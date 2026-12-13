interface LogoProps {
  size?: number
  className?: string
}

// Logo WasteResik (SVG di public/wasteresik_logo.svg)
export function Logo({ size = 36, className = '' }: LogoProps) {
  return (
    <img
      src="/wasteresik_logo.svg"
      alt="WasteResik"
      width={size}
      height={size}
      className={`object-contain ${className}`}
      draggable={false}
    />
  )
}

interface BrandMarkProps {
  size?: number
  variant?: 'dark' | 'light'
  showTagline?: boolean
  className?: string
}

// Logo + wordmark "WasteResik"
export function BrandMark({
  size = 36,
  variant = 'dark',
  showTagline = false,
  className = '',
}: BrandMarkProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <Logo size={size} />
      <div className="leading-tight">
        <p
          className={`font-bold tracking-tight ${
            variant === 'light' ? 'text-white' : 'text-slate-900'
          }`}
          style={{ fontSize: Math.max(14, size * 0.45) }}
        >
          WasteResik
        </p>
        {showTagline && (
          <p
            className={`text-[11px] font-medium ${
              variant === 'light' ? 'text-emerald-100/80' : 'text-slate-500'
            }`}
          >
            Kelola Sampah Terpilah
          </p>
        )}
      </div>
    </div>
  )
}
