import { ShieldCheck } from 'lucide-react'

export default function SafetyNotice({ compact = false, text }) {
  const defaultText =
    'Synthetic patients only. ContinuityPlus is a clinical documentation assistant — it never diagnoses or recommends treatment.'

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50/80 px-3 py-1 text-xs font-medium text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300">
        <ShieldCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
        <span>Synthetic Data &bull; Documentation Only</span>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
      <p className="leading-relaxed">{text || defaultText}</p>
    </div>
  )
}
