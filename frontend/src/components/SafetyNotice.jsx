import { ShieldCheck } from 'lucide-react'

export default function SafetyNotice({ compact = false, text }) {
  const defaultText =
    'Synthetic patients only. ContinuityPlus is a clinical documentation assistant — it never diagnoses or recommends treatment.'

  if (compact) {
    return (
      <div
        title="Synthetic data only. Documentation support, never diagnosis or treatment."
        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-olive-200 bg-olive-50/80 px-3 py-1 text-xs font-medium text-olive-800 dark:border-olive-500/30 dark:bg-olive-500/10 dark:text-olive-300"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
        <span className="hidden sm:inline">Synthetic Data &bull; Documentation Only</span>
        <span className="sm:hidden">Synthetic</span>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-greige-200 bg-greige-50 px-4 py-3 text-xs text-greige-600 dark:border-white/10 dark:bg-white/5 dark:text-greige-400">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-olive-700 dark:text-olive-400" />
      <p className="leading-relaxed">{text || defaultText}</p>
    </div>
  )
}
