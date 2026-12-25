import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  Check,
  ClipboardList,
  ClipboardPlus,
  FileText,
  GitCompareArrows,
  HeartHandshake,
  Keyboard,
  KeyRound,
  LayoutDashboard,
  Layers,
  MessageSquareText,
  Moon,
  Pill,
  Printer,
  ScrollText,
  Search,
  ShieldCheck,
  Stethoscope,
  Sun,
  SunMoon,
  Tags,
  UserRoundCheck,
  Users,
  X,
} from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'

// Everything on this page describes what the app actually does; keep it in step with README.md.

const DEMO_PATH = '/dashboard'

const NAV = [
  ['how-it-works', 'How it works'],
  ['memory', 'Memory'],
  ['compare', 'Compared'],
  ['features', 'Features'],
  ['uses', 'Who it’s for'],
  ['safety', 'Safety'],
]

const AT_A_GLANCE = [
  [BrainCircuit, 'Per-patient memory', 'Each patient’s history is stored and recalled on its own.'],
  [FileText, 'Briefs in seconds', 'Documented facts and pending items, ready before the visit.'],
  [ClipboardList, 'Nothing left pending', 'Every open item becomes a tracked follow-up.'],
  [ShieldCheck, 'No guessing', 'If it was never recorded, it says “Not documented”.'],
]

const STEPS = [
  [ClipboardPlus, 'Record', 'Save a structured visit note: complaint, observations, medicines, plan, pending items.'],
  [Layers, 'Remember', 'Hindsight stores it as long-term memory, tagged to that one patient.'],
  [BookOpenCheck, 'Recall', 'Briefs and Ask the Chart read only that patient’s memories, and show them.'],
]

const MEMORY_POINTS = [
  [Tags, 'One patient at a time', 'Strict per-patient tags, checked twice. No history leaks between patients.'],
  [Layers, 'One copy per record', 'Re-saving replaces a record’s memory. No duplicates, no conflicts.'],
  [UserRoundCheck, 'Profiles are not visits', 'Saved without a date, so registration day never reads as a visit.'],
  [AlertTriangle, 'Nothing recalled, nothing invented', 'No memories means the model is not called. You get “Not documented”.'],
  [KeyRound, 'IDs never reused', 'New patients never inherit an old patient’s memory.'],
  [BookOpenCheck, 'You see what it saw', 'Every brief and answer carries its memory trace.'],
]

const COMPARISON = [
  ['Preparing for a follow-up', 'Scroll back through old notes', 'A brief with facts and pending items, in seconds'],
  ['Pending results and referrals', 'Buried in free-text notes', 'Each one tracked as a follow-up until done'],
  ['Asking about a patient', 'Keyword search, then read', 'Ask in plain language and see the memories behind the answer'],
  ['What changed since last visit', 'Open two notes and compare by eye', 'Dose and blood pressure changes highlighted'],
  ['Something never recorded', 'Silent, so it can look normal', 'Listed as missing: “Not documented”'],
  ['Who saw the patient', 'Spread across separate notes', 'Attending doctor and care team on the profile'],
  ['Writing a prescription', 'Re-typed from the chart', 'Pre-filled from the visit, printed on one page'],
]

const FEATURES = [
  [FileText, 'Pre-visit brief', 'Facts kept apart from what is missing. One-page PDF.', '/briefs?patientId=P003'],
  [MessageSquareText, 'Ask the Chart', 'Plain-language answers from one patient’s records only.', '/chat?patientId=P003'],
  [GitCompareArrows, 'Compare visits', 'Dose changes, new results and BP differences, side by side.', '/visits/compare?patientId=P003'],
  [ClipboardList, 'Follow-ups', 'Every pending item, searchable, filterable, bulk-updatable.', '/follow-ups'],
  [Pill, 'Medicine picker', 'Search generics by name or class, with strength and form.', '/visits/new'],
  [Printer, 'Prescriptions', 'Pre-filled from a visit, with the attending doctor as prescriber.', '/prescriptions/new?patientId=P003'],
  [Stethoscope, 'Doctors and care teams', 'Attending doctors, patients treated, visits attended.', '/doctors'],
  [Search, 'Search everything', 'Patients, doctors, visits, follow-ups and medicines in one box.', DEMO_PATH],
  [Users, 'Patient profiles', 'Baseline, care team, timeline and saved memories.', '/patients/P003'],
]

const SHORTCUTS = [
  ['/', 'Search'],
  ['⌘K', 'Search'],
  ['N', 'New visit'],
  ['B', 'Brief'],
  ['C', 'Ask the Chart'],
  ['F', 'Follow-ups'],
  ['D', 'Doctors'],
  ['?', 'All shortcuts'],
]

const USES = [
  [Stethoscope, 'Clinicians', 'Walk into a follow-up knowing what changed and what is outstanding.'],
  [ClipboardList, 'Nurses and coordinators', 'Chase pending results and referrals from one list.'],
  [HeartHandshake, 'Shared-care teams', 'See who attends each patient and who saw them when.'],
  [Layers, 'Engineers', 'A working example of per-patient agent memory with Hindsight.'],
]

const SAFETY = [
  [ShieldCheck, 'Synthetic data only', 'Patients and doctors are confirmed synthetic; prescriptions print as specimens.'],
  [FileText, 'Documentation, not decisions', 'It never diagnoses or recommends treatment.'],
  [AlertTriangle, 'Honest about gaps', 'Missing information is listed as missing.'],
]

function scrollToSection(e, id) {
  e.preventDefault()
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(null, '', `#${id}`)
}

function DemoButton({ size = 'md' }) {
  const sizes = size === 'lg' ? 'px-5 py-3 text-base' : 'px-4 py-2 text-sm'
  return (
    <Link
      to={DEMO_PATH}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-olive-700 font-semibold text-white shadow-xs transition hover:bg-olive-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive-600 dark:bg-olive-600 dark:hover:bg-olive-500 ${sizes}`}
    >
      View demo
      <ArrowRight className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
    </Link>
  )
}

function SectionHeading({ eyebrow, title, children, inverted = false }) {
  return (
    <div className="max-w-2xl">
      <p className={`text-sm font-semibold ${inverted ? 'text-olive-300' : 'text-olive-700 dark:text-olive-400'}`}>{eyebrow}</p>
      <h2 className={`mt-2 text-3xl font-semibold tracking-tight sm:text-4xl ${inverted ? 'text-white' : 'text-greige-900 dark:text-white'}`}>
        {title}
      </h2>
      {children && (
        <p className={`mt-3 text-base leading-relaxed ${inverted ? 'text-olive-100/80' : 'text-greige-600 dark:text-greige-400'}`}>
          {children}
        </p>
      )}
    </div>
  )
}

function IconBadge({ icon: Icon, inverted = false }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${
        inverted
          ? 'bg-olive-300/10 text-olive-200 ring-olive-300/25'
          : 'bg-olive-50 text-olive-700 ring-olive-200 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30'
      }`}
    >
      <Icon className="h-4.5 w-4.5" />
    </span>
  )
}

// Mirrors the app's Memory trace (same headings and grouping), with example content for demo patient P003.
function MemoryTracePreview() {
  const groups = [
    ['Baseline profile', ['Allergic to sulfa drugs', 'Family history of cardiovascular disease']],
    ['Visit · 28 Nov 2026', ['BP 136/86, improving but not at target', 'Serum creatinine result still not received']],
  ]
  return (
    <figure className="rounded-xl bg-white p-5 text-greige-900 shadow-lg ring-1 ring-black/5 dark:bg-ink-900 dark:text-greige-100 dark:ring-white/10">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-olive-50 text-olive-700 ring-1 ring-olive-200 dark:bg-olive-400/10 dark:text-olive-300 dark:ring-olive-400/20">
          <BrainCircuit className="h-4.5 w-4.5" />
        </span>
        <div>
          <p className="text-sm font-semibold">
            Memory trace <span className="font-normal text-greige-500 dark:text-greige-400">· recalled from Hindsight</span>
          </p>
          <p className="text-xs text-greige-500 dark:text-greige-400">P003 Vikram Patel (Synthetic)</p>
        </div>
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-greige-700 dark:text-greige-300">
        <FileText className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
        Facts, by the document they came from
      </p>
      <div className="mt-2 space-y-2.5">
        {groups.map(([title, facts]) => (
          <div key={title} className="overflow-hidden rounded-lg border border-greige-200 dark:border-white/10">
            <p className="border-b border-greige-100 bg-greige-50 px-3 py-1.5 text-xs font-semibold text-greige-800 dark:border-white/10 dark:bg-white/5 dark:text-greige-200">
              {title}
            </p>
            <ul className="divide-y divide-greige-100 dark:divide-white/5">
              {facts.map((fact) => (
                <li key={fact} className="px-3 py-1.5 text-xs text-greige-800 dark:text-greige-200">
                  {fact}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-[11px] leading-relaxed text-greige-500 dark:text-greige-400">
        The model is given these memories and nothing else. Example layout; the demo shows the real trace.
      </figcaption>
    </figure>
  )
}

export default function LandingPage() {
  const { setTheme } = useTheme()
  const toggleTheme = () => setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')

  return (
    <div className="min-h-screen bg-paper text-greige-900 dark:bg-ink-950 dark:text-greige-100">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-greige-200/80 bg-paper/90 backdrop-blur dark:border-white/10 dark:bg-ink-950/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5" aria-label="ContinuityPlus home">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-olive-700 text-white shadow-xs dark:bg-olive-600">
              <Activity className="h-5 w-5" />
            </span>
            <span className="text-base font-bold tracking-tight text-greige-900 dark:text-white">ContinuityPlus</span>
          </Link>

          <nav aria-label="Sections" className="hidden items-center gap-0.5 lg:flex">
            {NAV.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => scrollToSection(e, id)}
                className={`rounded-md px-3 py-2 text-sm font-medium transition hover:bg-greige-100 hover:text-greige-900 dark:hover:bg-white/5 dark:hover:text-white ${
                  id === 'memory' ? 'text-olive-700 dark:text-olive-400' : 'text-greige-600 dark:text-greige-400'
                }`}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-greige-500 transition hover:bg-greige-100 hover:text-greige-800 dark:text-greige-400 dark:hover:bg-white/5 dark:hover:text-white"
              aria-label="Switch between light and dark mode"
            >
              <Moon className="h-5 w-5 dark:hidden" />
              <Sun className="hidden h-5 w-5 dark:block" />
            </button>
            <DemoButton />
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pt-16 pb-16 sm:px-8 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-greige-200 bg-white px-3 py-1 text-xs font-medium text-greige-600 dark:border-white/10 dark:bg-white/5 dark:text-greige-300">
              <span className="h-1.5 w-1.5 rounded-full bg-olive-600 dark:bg-olive-400" />
              Clinical documentation continuity, powered by memory
            </p>
            <h1 className="mt-6 text-5xl leading-[1.05] font-semibold tracking-tight text-greige-900 sm:text-7xl dark:text-white">
              Every visit remembers.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-greige-600 sm:text-xl dark:text-greige-300">
              ContinuityPlus remembers each patient’s history, so the next visit starts with what was documented and
              what is still pending.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <DemoButton size="lg" />
              <a
                href="#how-it-works"
                onClick={(e) => scrollToSection(e, 'how-it-works')}
                className="inline-flex items-center gap-2 rounded-lg border border-greige-300 bg-white px-5 py-3 text-base font-semibold text-greige-700 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-200 dark:hover:bg-white/10"
              >
                See how it works
              </a>
            </div>
          </div>

          <ul className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {AT_A_GLANCE.map(([icon, title, body]) => (
              <li
                key={title}
                className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900"
              >
                <IconBadge icon={icon} />
                <p className="mt-4 font-semibold text-greige-900 dark:text-white">{title}</p>
                <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">{body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center text-xs text-greige-500 dark:text-greige-400">
            Synthetic patients only. A documentation assistant: it never diagnoses or recommends treatment.
          </p>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-16 border-t border-greige-200 dark:border-white/10">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <SectionHeading eyebrow="How it works" title="Record once. Remember at every visit after." />
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {STEPS.map(([icon, title, body], i) => (
                <li key={title} className="flex gap-4 rounded-xl border border-greige-200 bg-white p-5 dark:border-white/10 dark:bg-ink-900">
                  <IconBadge icon={icon} />
                  <div>
                    <p className="font-semibold text-greige-900 dark:text-white">
                      <span className="mr-1.5 text-greige-400">{i + 1}.</span>
                      {title}
                    </p>
                    <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Memory: the highlighted section */}
        <section id="memory" className="scroll-mt-16 bg-olive-950 text-greige-100 dark:border-y dark:border-olive-500/25">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeading eyebrow="The memory layer" title="Memory is the heart of ContinuityPlus." inverted>
                Built on{' '}
                <a
                  href="https://github.com/vectorize-io/hindsight"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-white underline decoration-olive-400 underline-offset-2 hover:decoration-white"
                >
                  Hindsight
                </a>
                . Each record is written once, tagged to one patient, and recalled only for that patient.
              </SectionHeading>
              <p className="flex shrink-0 items-center gap-2 self-start rounded-full bg-olive-300/10 px-3.5 py-1.5 font-mono text-xs text-olive-200 ring-1 ring-olive-300/25 lg:self-auto">
                <Tags className="h-3.5 w-3.5" />
                tags = [&quot;patient:P003&quot;] · all_strict
              </p>
            </div>

            {/* Flow */}
            <ol className="mt-12 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
              {[
                [ClipboardPlus, 'A visit is saved', 'visit:P003:vis_demo_003b', true],
                [BrainCircuit, 'Hindsight remembers it', 'Facts extracted and linked across visits', false],
                [FileText, 'The next visit recalls it', 'Brief and Ask the Chart, with the trace', false],
              ].flatMap(([icon, title, detail, mono], i) => {
                const node = (
                  <li key={title} className="rounded-xl border border-olive-300/20 bg-white/[0.04] p-5">
                    <IconBadge icon={icon} inverted />
                    <p className="mt-4 font-semibold text-white">{title}</p>
                    <p className={`mt-1 text-olive-100/70 ${mono ? 'font-mono text-xs' : 'text-sm'}`}>{detail}</p>
                  </li>
                )
                const arrow = (
                  <li key={`arrow-${title}`} aria-hidden="true" className="hidden items-center justify-center text-olive-300/60 md:flex">
                    <ArrowRight className="h-5 w-5" />
                  </li>
                )
                return i < 2 ? [node, arrow] : [node]
              })}
            </ol>

            {/* Safeguards + trace */}
            <div className="mt-14 grid gap-10 lg:grid-cols-[1.35fr_1fr]">
              <div>
                <h3 className="text-lg font-semibold text-white">Six safeguards that keep recall clean</h3>
                <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                  {MEMORY_POINTS.map(([icon, title, body]) => (
                    <li key={title} className="flex gap-3.5">
                      <IconBadge icon={icon} inverted />
                      <div>
                        <p className="font-semibold text-white">{title}</p>
                        <p className="mt-1 text-sm leading-snug text-olive-100/70">{body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <MemoryTracePreview />
            </div>
          </div>
        </section>

        {/* Compared with traditional systems */}
        <section id="compare" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-20 sm:px-8">
          <SectionHeading eyebrow="Compared" title="Where it beats a traditional hospital record system.">
            Record systems store notes. ContinuityPlus remembers what those notes mean for the next visit.
          </SectionHeading>
          <div className="mt-10 overflow-hidden rounded-xl border border-greige-200 bg-white dark:border-white/10 dark:bg-ink-900">
            <div className="hidden grid-cols-[1fr_1.1fr_1.3fr] gap-4 border-b border-greige-200 bg-greige-50 px-5 py-3 text-xs font-semibold text-greige-600 md:grid dark:border-white/10 dark:bg-white/5 dark:text-greige-400">
              <span>Task</span>
              <span>Traditional record systems</span>
              <span className="text-olive-700 dark:text-olive-400">ContinuityPlus</span>
            </div>
            <ul className="divide-y divide-greige-100 dark:divide-white/5">
              {COMPARISON.map(([task, before, after]) => (
                <li key={task} className="grid gap-2 px-5 py-4 md:grid-cols-[1fr_1.1fr_1.3fr] md:items-center md:gap-4">
                  <span className="font-semibold text-greige-900 dark:text-white">{task}</span>
                  <span className="flex items-start gap-2 text-sm text-greige-500 dark:text-greige-400">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-greige-400" aria-label="Traditional:" />
                    {before}
                  </span>
                  <span className="flex items-start gap-2 text-sm font-medium text-greige-800 dark:text-greige-200">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-olive-700 dark:text-olive-400" aria-label="ContinuityPlus:" />
                    {after}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-xs text-greige-500 dark:text-greige-400">
            ContinuityPlus focuses on continuity between visits. It does not handle orders, billing or scheduling.
          </p>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-y border-greige-200 bg-white dark:border-white/10 dark:bg-ink-900">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <SectionHeading eyebrow="Features" title="Everything a follow-up needs.">
              Every card opens the real page in the demo.
            </SectionHeading>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(([Icon, title, body, to]) => (
                <Link
                  key={title}
                  to={to}
                  className="group flex items-start gap-4 rounded-xl border border-greige-200 bg-paper/50 p-5 transition hover:border-olive-300 hover:bg-olive-50/40 dark:border-white/10 dark:bg-white/[0.02] dark:hover:border-olive-500/40 dark:hover:bg-olive-500/5"
                >
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-olive-700 dark:text-olive-400" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center justify-between gap-2 font-semibold text-greige-900 dark:text-white">
                      {title}
                      <ArrowRight className="h-4 w-4 shrink-0 text-greige-300 transition group-hover:translate-x-0.5 group-hover:text-olive-700 dark:text-greige-600 dark:group-hover:text-olive-400" />
                    </p>
                    <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">{body}</p>
                  </div>
                </Link>
              ))}
            </div>

            <h3 className="mt-14 text-lg font-semibold text-greige-900 dark:text-white">Built in everywhere</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                to={DEMO_PATH}
                className="rounded-xl border border-greige-200 p-5 transition hover:border-olive-300 dark:border-white/10 dark:hover:border-olive-500/40"
              >
                <LayoutDashboard className="h-5 w-5 text-olive-700 dark:text-olive-400" />
                <p className="mt-3 font-semibold text-greige-900 dark:text-white">Dashboard</p>
                <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">
                  Patients needing attention, ranked by open items.
                </p>
              </Link>
              <Link
                to="/activity-log"
                className="rounded-xl border border-greige-200 p-5 transition hover:border-olive-300 dark:border-white/10 dark:hover:border-olive-500/40"
              >
                <ScrollText className="h-5 w-5 text-olive-700 dark:text-olive-400" />
                <p className="mt-3 font-semibold text-greige-900 dark:text-white">Activity log</p>
                <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">
                  Saves, edits, briefs and questions, each with its details.
                </p>
              </Link>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex flex-col items-start justify-start rounded-xl border border-greige-200 p-5 text-left transition hover:border-olive-300 dark:border-white/10 dark:hover:border-olive-500/40"
              >
                <SunMoon className="h-5 w-5 text-olive-700 dark:text-olive-400" />
                <p className="mt-3 font-semibold text-greige-900 dark:text-white">Light and dark themes</p>
                <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">
                  Or follow the system. <span className="font-medium text-olive-700 dark:text-olive-400">Click to try it.</span>
                </p>
              </button>
              <div className="rounded-xl border border-greige-200 p-5 dark:border-white/10">
                <Keyboard className="h-5 w-5 text-olive-700 dark:text-olive-400" />
                <p className="mt-3 font-semibold text-greige-900 dark:text-white">Keyboard shortcuts</p>
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Keyboard shortcuts">
                  {SHORTCUTS.map(([key, label]) => (
                    <li key={key} title={label}>
                      <kbd className="inline-flex min-w-6 justify-center rounded border border-greige-300 bg-greige-50 px-1.5 py-0.5 font-mono text-[11px] text-greige-700 dark:border-white/15 dark:bg-white/5 dark:text-greige-300">
                        {key}
                      </kbd>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-greige-500 dark:text-greige-400">Search, record, brief, chart, follow-ups, doctors.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Who it's for */}
        <section id="uses" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-20 sm:px-8">
          <SectionHeading eyebrow="Who it’s for" title="For whoever picks up where the last visit left off." />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {USES.map(([icon, title, body]) => (
              <li key={title} className="rounded-xl border border-greige-200 bg-white p-5 dark:border-white/10 dark:bg-ink-900">
                <IconBadge icon={icon} />
                <p className="mt-4 font-semibold text-greige-900 dark:text-white">{title}</p>
                <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Safety */}
        <section id="safety" className="scroll-mt-16 border-t border-greige-200 dark:border-white/10">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <SectionHeading eyebrow="Safety" title="Clear about what it is, and what it is not." />
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {SAFETY.map(([icon, title, body]) => (
                <li key={title} className="flex gap-4 rounded-xl border border-greige-200 bg-white p-5 dark:border-white/10 dark:bg-ink-900">
                  <IconBadge icon={icon} />
                  <div>
                    <p className="font-semibold text-greige-900 dark:text-white">{title}</p>
                    <p className="mt-1 text-sm leading-snug text-greige-600 dark:text-greige-400">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-greige-500 dark:text-greige-400">
              Built with React and Vite, Tailwind CSS, FastAPI, Hindsight Cloud for memory, and Groq for language model
              inference.
            </p>
          </div>
        </section>

        {/* Closing call to action */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-olive-800 px-8 py-10 text-white sm:flex-row sm:items-center dark:bg-olive-900">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">See it with patients already loaded.</h2>
              <p className="mt-2 max-w-xl text-sm text-olive-100">
                6 synthetic patients, 12 visits and 5 doctors, ready for briefs, questions and comparisons.
              </p>
            </div>
            <Link
              to={DEMO_PATH}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-5 py-3 text-base font-semibold text-olive-800 transition hover:bg-olive-50"
            >
              View demo
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-greige-200 dark:border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-greige-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:text-greige-400">
          <p>
            <span className="font-semibold text-greige-700 dark:text-greige-200">ContinuityPlus</span> · Every visit
            remembers.
          </p>
          <p>Synthetic data only · Documentation only</p>
        </div>
      </footer>
    </div>
  )
}
