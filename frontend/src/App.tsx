import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpenText,
  BrainCircuit,
  ChevronRight,
  Gauge,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BrowserRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom'
import {
  getAnalyticsSummary,
  getHealth,
  getModelInfo,
  getStudent,
  getStudentsPage,
  predictStudent,
} from './lib/api'
import type {
  AnalyticsSummary,
  ModelInfo,
  PredictionRequest,
  PredictionResponse,
  RiskCategory,
  StudentRecord,
  StudentSort,
  StudentsPage,
} from './types'

type BackendMode = 'checking' | 'live'

const navItems = [
  { label: 'Overview', path: '/', icon: LayoutDashboard },
  { label: 'Directory', path: '/directory', icon: Users },
  { label: 'Prediction', path: '/prediction', icon: Gauge },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Intervention', path: '/intervention', icon: Network },
  { label: 'Model info', path: '/model-info', icon: BrainCircuit },
]

const riskPalette: Record<RiskCategory, string> = {
  Stable: '#60a5fa',
  'Slow Decline': '#a78bfa',
  'Fast Collapse': '#f97316',
}

const sortOptions: { value: StudentSort; label: string }[] = [
  { value: 'risk_desc', label: 'Sort by risk (high to low)' },
  { value: 'risk_asc', label: 'Sort by risk (low to high)' },
  { value: 'score_asc', label: 'Sort by score (low to high)' },
  { value: 'student_id', label: 'Sort by student ID' },
]

const DIRECTORY_PAGE_SIZE = 50
// Weeks with fewer observations than this are hidden from the trend chart:
// averages over a handful of rows are not reliable.
const TREND_MIN_ROWS = 100
const BACKEND_RETRY_MS = 5000

const defaultPrediction: PredictionRequest = {
  student_id: 6516,
  week: 7,
  mean_score: 60,
  deadline_miss_rate: 0.2,
  submission_count: 3,
  total_clicks: 250,
  active_days: 5,
  resource_diversity: 4,
  click_decay: -37,
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

// The dataset has no student names, so students are labelled by their ID.
function studentLabel(studentId: number): string {
  return `Student ${studentId}`
}

function formatCount(value: number | undefined | null): string {
  return value === undefined || value === null ? '—' : value.toLocaleString()
}

// ---------------------------------------------------------------------------
// Data-loading helpers
// ---------------------------------------------------------------------------

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/**
 * Runs `loader` when the page mounts and whenever `deps` change. While `enabled`
 * is false (backend not ready) it stays in the loading state. Old requests are
 * cancelled, and the previous data stays visible while a new request is running.
 */
function useAsync<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  enabled = true,
) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: true, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    if (!enabled) {
      setState({ data: null, loading: true, error: null })
      return () => controller.abort()
    }

    setState((current) => ({ data: current.data, loading: true, error: null }))

    loader(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, loading: false, error: null })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ data: null, loading: false, error: describeError(error) })
        }
      })

    return () => controller.abort()
    // The loader function is re-created on every render; `deps` says when to reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, attempt])

  return { ...state, retry: () => setAttempt((value) => value + 1) }
}

/** Checks /health, and keeps retrying every few seconds until the model is ready. */
function useBackendStatus() {
  const [mode, setMode] = useState<BackendMode>('checking')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let timer: number | undefined
    const controller = new AbortController()

    const check = async () => {
      try {
        const health = await getHealth(controller.signal)
        if (!active) return

        if (health.status === 'ok' && health.model_loaded) {
          setMode('live')
          setMessage(null)
          return
        }

        setMode('checking')
        setMessage(
          health.model_error
            ? `The API is running, but the prediction model is not available (${health.model_error}). Check the backend log.`
            : 'The API is running, but the prediction model is not ready yet.',
        )
      } catch (error) {
        if (!active) return
        setMode('checking')
        setMessage(describeError(error))
      }

      timer = window.setTimeout(() => void check(), BACKEND_RETRY_MS)
    }

    void check()

    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [])

  return { mode, message }
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}

function AppShell() {
  const { mode: backendMode, message: backendMessage } = useBackendStatus()
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-screen bg-[#07111f] text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-72 border-r border-white/10 bg-[#0b1729]/95 p-6 lg:flex lg:flex-col">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/30">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-[0.34em] text-blue-200/70">StudyDrift</div>
              <div className="text-xl font-semibold text-white">Academic intelligence</div>
            </div>
          </div>

          <nav className="space-y-2">
            {navItems.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                    isActive
                      ? 'bg-blue-500/15 text-blue-100 ring-1 ring-blue-400/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-slate-900 to-slate-950 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-blue-200/70">
              <ShieldCheck className="h-3.5 w-3.5" />
              Model status
            </div>
            <div className="text-sm text-slate-200">
              {backendMode === 'live' ? 'Live backend connected' : 'Checking connection'}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-white/10 bg-[#0b1729]/85 backdrop-blur-xl">
            <div className="flex items-center justify-between px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-200 lg:hidden"
                  aria-label="Toggle navigation"
                  onClick={() => setIsMobileNavOpen((value) => !value)}
                >
                  {isMobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.32em] text-slate-400">Student support</div>
                  <h1 className="text-lg font-semibold text-white">StudyDrift</h1>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 md:flex">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {backendMode === 'live' ? 'Live' : 'Checking'}
                </div>
                <button
                  type="button"
                  className="rounded-full border border-white/10 bg-white/5 p-2 text-slate-200 transition hover:bg-white/10"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isMobileNavOpen && (
              <div className="border-t border-white/10 bg-[#0b1729] p-3 lg:hidden">
                <nav className="grid gap-2">
                  {navItems.map(({ label, path, icon: Icon }) => (
                    <NavLink
                      key={path}
                      to={path}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${
                          isActive ? 'bg-blue-500/15 text-white' : 'text-slate-300'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </NavLink>
                  ))}
                </nav>
              </div>
            )}
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8">
            {backendMessage && (
              <div className="mb-6 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{backendMessage} This page keeps checking automatically.</span>
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22 }}
              >
                <Routes>
                  <Route path="/" element={<OverviewPage backendMode={backendMode} />} />
                  <Route path="/directory" element={<DirectoryPage backendMode={backendMode} />} />
                  <Route path="/student/:studentId" element={<StudentDetailPage backendMode={backendMode} />} />
                  <Route path="/prediction" element={<PredictionPage backendMode={backendMode} />} />
                  <Route path="/analytics" element={<AnalyticsPage backendMode={backendMode} />} />
                  <Route path="/intervention" element={<InterventionPage backendMode={backendMode} />} />
                  <Route path="/model-info" element={<ModelInfoPage backendMode={backendMode} />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  )
}

function OverviewPage({ backendMode }: { backendMode: BackendMode }) {
  const ready = backendMode === 'live'
  const summary = useAsync<AnalyticsSummary>((signal) => getAnalyticsSummary(signal), [], ready)
  const queue = useAsync<StudentsPage>(
    (signal) => getStudentsPage({ limit: 4, sort: 'risk_desc' }, signal),
    [],
    ready,
  )

  const students = summary.data?.students ?? null
  const summaryLoading = summary.loading && !summary.data

  const distribution = useMemo(
    () =>
      (Object.keys(riskPalette) as RiskCategory[]).map((name) => ({
        name,
        value: students?.by_drift_category[name] ?? 0,
        fill: riskPalette[name],
      })),
    [students],
  )

  const trendData = useMemo(
    () =>
      (summary.data?.weekly_trend ?? [])
        .filter((point) => point.rows >= TREND_MIN_ROWS)
        .map((point) => ({ name: `W${point.week}`, drift: point.avg_total_drift })),
    [summary.data],
  )

  const attention = students
    ? students.by_drift_category['Slow Decline'] + students.by_drift_category['Fast Collapse']
    : undefined
  const topStudents = queue.data?.items ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational overview"
        description="Track active risk, academic decline, and intervention load across the current student cohort."
      />

      <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-blue-200/75">
        <Sparkles className="h-3.5 w-3.5" />
        {ready ? 'Live behaviour signals' : 'Loading live cohort'}
      </div>

      {summary.error && <InlineError message={summary.error} onRetry={summary.retry} />}
      {summary.data && !students && (
        <InlineError message="Student risk scores are not available, so only dataset statistics can be shown." />
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Students monitored"
          value={formatCount(students?.total ?? summary.data?.dataset.unique_students)}
          helper="Current cohort"
        />
        <MetricCard label="Elevated risk" value={formatCount(students?.signal_counts.risk_ge_0_55)} helper="Risk >= 55%" tone="amber" />
        <MetricCard label="Academic decline" value={formatCount(students?.signal_counts.mean_score_below_65)} helper="Scores below 65" tone="violet" />
        <MetricCard label="Needs early intervention" value={formatCount(attention)} helper="Slow decline and collapse" tone="orange" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Risk distribution</p>
              <h2 className="mt-2 text-xl font-semibold text-white">Cohort risk mix</h2>
            </div>
            <div className="rounded-full border border-white/10 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300">
              Current snapshot
            </div>
          </div>

          <div className="h-72">
            {summaryLoading ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={4}>
                    {distribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} students`, 'Students']} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {distribution.map((item) => (
              <div key={item.name} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.fill }} />
                {item.name}
                <span className="text-slate-400">{students ? item.value.toLocaleString() : ''}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Engagement</p>
          <h2 className="mt-2 text-xl font-semibold text-white">Weekly behaviour trend</h2>
          <p className="mt-1 text-xs text-slate-400">
            Average drift score per week from the dataset (not model output). Weeks with fewer than {TREND_MIN_ROWS} observations are hidden.
          </p>
          <div className="mt-5 h-72">
            {summaryLoading ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.18)" strokeDasharray="4 4" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                  <Tooltip formatter={(value) => [Number(value).toFixed(1), 'Avg drift score']} />
                  <Area type="monotone" dataKey="drift" stroke="#60a5fa" strokeWidth={3} fill="url(#trendFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>
      </div>

      <Panel>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Students requiring attention</p>
            <h2 className="mt-2 text-xl font-semibold text-white">Priority review queue</h2>
          </div>
          <NavLink to="/directory" className="inline-flex items-center gap-2 text-sm text-blue-200 hover:text-white">
            Open full directory <ArrowRight className="h-4 w-4" />
          </NavLink>
        </div>

        {queue.error ? (
          <InlineError message={queue.error} onRetry={queue.retry} />
        ) : queue.loading && !queue.data ? (
          <Skeleton className="h-40" />
        ) : (
          <div className="space-y-3">
            {topStudents.map((student) => (
              <NavLink
                key={student.student_id}
                to={`/student/${student.student_id}`}
                className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/50 p-3 transition hover:border-blue-400/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-medium text-white">{studentLabel(student.student_id)}</div>
                  <div className="text-sm text-slate-400">
                    Latest week {student.last_week} · {student.intervention}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200">
                    {student.drift_category}
                  </span>
                  <span className="text-lg font-semibold text-white">{formatPercentage(student.dropout_risk)}</span>
                </div>
              </NavLink>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}

function DirectoryPage({ backendMode }: { backendMode: BackendMode }) {
  const ready = backendMode === 'live'
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'All' | RiskCategory>('All')
  const [sortKey, setSortKey] = useState<StudentSort>('risk_desc')
  const [page, setPage] = useState(0)

  // Wait briefly after typing so the server is not asked on every keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(0)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query])

  const students = useAsync<StudentsPage>(
    (signal) =>
      getStudentsPage(
        {
          limit: DIRECTORY_PAGE_SIZE,
          offset: page * DIRECTORY_PAGE_SIZE,
          sort: sortKey,
          drift_category: category === 'All' ? undefined : category,
          search: search || undefined,
        },
        signal,
      ),
    [page, sortKey, category, search],
    ready,
  )

  const items = students.data?.items ?? []
  const total = students.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE))
  const pageStart = page * DIRECTORY_PAGE_SIZE

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student directory"
        description="Search the cohort by risk, academic signal, and student ID."
      />

      <Panel>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search by student ID"
              placeholder="Search by student ID"
              inputMode="numeric"
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 py-2.5 pl-9 pr-3 text-sm text-white outline-none transition focus:border-blue-400/60"
            />
          </label>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as 'All' | RiskCategory)
                setPage(0)
              }}
              aria-label="Filter by category"
              className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400/60"
            >
              <option value="All">All categories</option>
              <option value="Stable">Stable</option>
              <option value="Slow Decline">Slow decline</option>
              <option value="Fast Collapse">Fast collapse</option>
            </select>

            <select
              value={sortKey}
              onChange={(event) => {
                setSortKey(event.target.value as StudentSort)
                setPage(0)
              }}
              aria-label="Sort students"
              className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400/60"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Panel>

      <Panel>
        {students.error ? (
          <InlineError message={students.error} onRetry={students.retry} />
        ) : students.loading && !students.data ? (
          <Skeleton className="h-72" />
        ) : items.length === 0 ? (
          <EmptyState title="No students match the current filters" message="Try another student ID or choose a broader category." />
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${students.loading ? 'opacity-60' : ''}`}>
              <table className="min-w-full border-separate border-spacing-y-2 text-left">
                <thead>
                  <tr className="text-xs uppercase tracking-[0.22em] text-slate-400">
                    <th className="pb-3 pr-4">Student</th>
                    <th className="pb-3 pr-4">Risk</th>
                    <th className="pb-3 pr-4">Mean score</th>
                    <th className="pb-3 pr-4">Category</th>
                    <th className="pb-3 pr-4">Intervention</th>
                    <th className="pb-3 pr-4 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((student) => (
                    <tr key={student.student_id} className="rounded-2xl bg-slate-950/40 text-sm text-slate-200">
                      <td className="rounded-l-2xl border border-white/10 border-r-0 px-4 py-3">
                        <div className="font-medium text-white">{studentLabel(student.student_id)}</div>
                        <div className="text-xs text-slate-400">#{student.student_id}</div>
                      </td>
                      <td className="border border-white/10 border-l-0 border-r-0 px-4 py-3">
                        {formatPercentage(student.dropout_risk)}
                      </td>
                      <td className="border border-white/10 border-l-0 border-r-0 px-4 py-3">{student.mean_score.toFixed(1)}%</td>
                      <td className="border border-white/10 border-l-0 border-r-0 px-4 py-3">
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200">
                          {student.drift_category}
                        </span>
                      </td>
                      <td className="border border-white/10 border-l-0 border-r-0 px-4 py-3 text-slate-300">{student.intervention}</td>
                      <td className="rounded-r-2xl border border-white/10 border-l-0 px-4 py-3 text-right">
                        <NavLink to={`/student/${student.student_id}`} className="inline-flex items-center gap-2 text-blue-200 hover:text-white">
                          View details <ChevronRight className="h-4 w-4" />
                        </NavLink>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-sm text-slate-300 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing {(pageStart + 1).toLocaleString()}–{(pageStart + items.length).toLocaleString()} of {total.toLocaleString()} students
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(0, value - 1))}
                  disabled={page === 0 || students.loading}
                  className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white transition hover:border-blue-400/60 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span>
                  Page {(page + 1).toLocaleString()} of {pageCount.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((value) => value + 1)}
                  disabled={page >= pageCount - 1 || students.loading}
                  className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white transition hover:border-blue-400/60 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}

function StudentDetailPage({ backendMode }: { backendMode: BackendMode }) {
  const { studentId } = useParams()
  const id = Number(studentId)
  const validId = Number.isInteger(id) && id >= 1
  const ready = backendMode === 'live'
  const result = useAsync<StudentRecord>((signal) => getStudent(id, signal), [id], ready && validId)

  if (!validId) {
    return <EmptyState title="Student record unavailable" message="That student ID is not valid." />
  }

  if (result.error) {
    return <EmptyState title="Student record unavailable" message={result.error} />
  }

  const student = result.data
  if (!student) {
    return <Skeleton className="h-96" />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={studentLabel(student.student_id)}
        description={`Student ID ${student.student_id} • Latest week ${student.last_week}`}
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Prediction</p>
              <h2 className="mt-2 text-3xl font-semibold text-white">{formatPercentage(student.dropout_risk)}</h2>
            </div>
            <RiskPill category={student.drift_category} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InfoTile label="Student ID" value={student.student_id.toString()} />
            <InfoTile label="Intervention" value={student.intervention} />
            <InfoTile label="Mean score" value={`${student.mean_score.toFixed(1)}%`} />
            <InfoTile label="Deadline miss rate" value={student.deadline_miss_rate.toFixed(2)} />
          </div>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Model note</p>
          <div className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
            <p>
              This risk estimate is intended to support educator review. It is an estimate, not a deterministic judgment about the student’s future outcome.
            </p>
            <p>
              The dropout risk comes from the model. The drift category, drift score and intervention are rule-based and are not model predictions.
            </p>
            <p>
              The recommendation should be interpreted alongside the student’s academic context and advising relationship.
            </p>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Academic signals</p>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            <MetricRow label="Mean score" value={`${student.mean_score.toFixed(1)}%`} />
            <MetricRow label="Submission count" value={student.submission_count.toString()} />
            <MetricRow label="Active days" value={student.active_days.toString()} />
            <MetricRow label="Resource diversity" value={student.resource_diversity.toString()} />
          </div>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Learning activity</p>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            <MetricRow label="Weekly clicks" value={student.total_clicks.toLocaleString()} />
            <MetricRow label="Click decay" value={student.click_decay.toLocaleString()} />
            <MetricRow label="Latest week" value={`Week ${student.last_week}`} />
            <MetricRow label="Deadline miss rate" value={student.deadline_miss_rate.toFixed(2)} />
            <MetricRow label="Drift score (rule-based)" value={student.total_drift.toFixed(1)} />
          </div>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Intervention strategy</p>
          <div className="mt-4 rounded-2xl border border-blue-500/20 bg-blue-500/10 p-4 text-sm text-slate-200">
            <div className="font-medium text-white">{student.intervention}</div>
            <p className="mt-2 text-slate-300">
              {student.drift_category === 'Fast Collapse' && 'Escalate to an instructor review and schedule immediate follow-up with the student.'}
              {student.drift_category === 'Slow Decline' && 'Use a tutoring referral and weekly progress check to stabilize engagement.'}
              {student.drift_category === 'Stable' && 'Continue a monitored cadence with routine academic check-ins.'}
            </p>
          </div>
        </Panel>
      </div>
    </div>
  )
}

function PredictionPage({ backendMode }: { backendMode: BackendMode }) {
  const [formData, setFormData] = useState<PredictionRequest>(defaultPrediction)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [result, setResult] = useState<PredictionResponse | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateField = (field: keyof PredictionRequest, value: number) => {
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const validate = () => {
    const nextErrors: Record<string, string> = {}

    Object.entries(formData).forEach(([field, value]) => {
      if (!Number.isFinite(value)) {
        nextErrors[field] = 'Enter a valid number.'
      }
    })

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (backendMode !== 'live') {
      setError('Live backend is not available. The prediction endpoint is disabled until the model service is running.')
      setResult(null)
      return
    }

    if (!validate()) {
      setError('Please correct the highlighted values before submitting.')
      return
    }

    try {
      setSubmitting(true)
      setError(null)
      const response = await predictStudent(formData)
      setResult(response)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Prediction request failed.')
      setResult(null)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prediction workspace"
        description="Use the verified API contract to create a risk estimate for a student observation."
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Student ID" value={formData.student_id} onChange={(value) => updateField('student_id', value)} error={errors.student_id} />
              <Field label="Week" value={formData.week} onChange={(value) => updateField('week', value)} error={errors.week} />
              <Field label="Mean score" value={formData.mean_score} onChange={(value) => updateField('mean_score', value)} error={errors.mean_score} suffix="%" />
              <Field label="Deadline miss rate" value={formData.deadline_miss_rate} onChange={(value) => updateField('deadline_miss_rate', value)} error={errors.deadline_miss_rate} />
              <Field label="Submission count" value={formData.submission_count} onChange={(value) => updateField('submission_count', value)} error={errors.submission_count} />
              <Field label="Total clicks" value={formData.total_clicks} onChange={(value) => updateField('total_clicks', value)} error={errors.total_clicks} />
              <Field label="Active days" value={formData.active_days} onChange={(value) => updateField('active_days', value)} error={errors.active_days} />
              <Field label="Resource diversity" value={formData.resource_diversity} onChange={(value) => updateField('resource_diversity', value)} error={errors.resource_diversity} />
              <Field label="Click decay" value={formData.click_decay} onChange={(value) => updateField('click_decay', value)} error={errors.click_decay} className="md:col-span-2" />
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-100">
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:bg-slate-600"
              >
                {submitting ? 'Running prediction…' : 'Run prediction'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormData(defaultPrediction)
                  setResult(null)
                  setError(null)
                  setErrors({})
                }}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-200"
              >
                Reset form
              </button>
            </div>
          </form>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Prediction outcome</p>
          {result ? (
            <div className="mt-4 space-y-4">
              <div className="text-3xl font-semibold text-white">{formatPercentage(result.dropout_risk)}</div>
              <div className="flex items-center gap-2">
                <RiskPill category={result.drift_category} />
                <span className="rounded-full border border-white/10 bg-slate-900/50 px-2.5 py-1 text-xs text-slate-200">
                  {result.prediction === 1 ? 'At risk' : 'Below threshold'}
                </span>
              </div>
              <div className="rounded-2xl border border-blue-500/20 bg-blue-500/10 p-4 text-sm text-slate-200">
                <div className="font-medium text-white">Intervention guidance</div>
                <div className="mt-2">{result.intervention}</div>
              </div>
              <div className="text-xs text-slate-400">
                Dropout risk and the at-risk flag come from the model. Drift category and drift score ({result.total_drift.toFixed(1)}) are rule-based.
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-white/10 bg-slate-900/50 p-6 text-sm text-slate-300">
              {backendMode === 'live'
                ? 'Submit the form to receive the live prediction response from the existing FastAPI endpoint.'
                : 'The backend is offline or not yet initialized, so live predictions remain unavailable until the API is running.'}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}

function AnalyticsPage({ backendMode }: { backendMode: BackendMode }) {
  const ready = backendMode === 'live'
  const summary = useAsync<AnalyticsSummary>((signal) => getAnalyticsSummary(signal), [], ready)

  const students = summary.data?.students ?? null
  const dataset = summary.data?.dataset
  const quality = summary.data?.data_quality

  const distribution = useMemo(
    () =>
      (Object.keys(riskPalette) as RiskCategory[]).map((name) => ({
        name,
        value: students?.by_drift_category[name] ?? 0,
        fill: riskPalette[name],
      })),
    [students],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk and drift analysis"
        description="Academic drift and engagement signals mapped into the current MABD implementation."
      />

      {summary.error && <InlineError message={summary.error} onRetry={summary.retry} />}

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Risk category breakdown</p>
          <div className="mt-5 h-72">
            {summary.loading && !summary.data ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={distribution} dataKey="value" outerRadius={86} innerRadius={48} paddingAngle={4}>
                    {distribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Categories are rule-based (drift score thresholds), not model predictions.
          </p>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Feature view</p>
          <div className="mt-5 space-y-4 text-sm text-slate-300">
            <MetricRow label="Mean score" value="Model features available from the API request schema" />
            <MetricRow label="Academic drift" value="Cycles between score, deadline performance, and submissions" />
            <MetricRow label="Interaction drift" value="Behavioural signals from clicks, active days, and diversity" />
            <MetricRow label="Temporal drift" value="Weekly pattern changes used by the MABD feature engineering pipeline" />
          </div>
        </Panel>
      </div>

      {dataset && quality && (
        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Dataset statistics (not model metrics)</p>
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 text-sm text-slate-300">
              <MetricRow label="Rows in dataset" value={formatCount(dataset.rows)} />
              <MetricRow label="Unique students" value={formatCount(dataset.unique_students)} />
              <MetricRow label="Weeks covered" value={`${dataset.week_min} to ${dataset.week_max}`} />
              <MetricRow
                label="Dropout label share of rows"
                value={dataset.dropout_label_share_of_rows === null ? '—' : `${(dataset.dropout_label_share_of_rows * 100).toFixed(1)}%`}
              />
            </div>
            <div className="space-y-3 text-sm text-slate-300">
              <MetricRow label="Duplicate student/week rows" value={formatCount(quality.duplicate_student_week_rows)} />
              <MetricRow label="Students with conflicting labels" value={formatCount(quality.students_with_conflicting_labels)} />
              <MetricRow label="Students with several latest-week rows" value={formatCount(quality.students_with_multiple_rows_at_latest_week)} />
              <MetricRow label="…whose rows differ in features" value={formatCount(quality.students_whose_latest_week_rows_differ_in_features)} />
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-400">{quality.note}</p>
        </Panel>
      )}
    </div>
  )
}

function InterventionPage({ backendMode }: { backendMode: BackendMode }) {
  const ready = backendMode === 'live'
  const summary = useAsync<AnalyticsSummary>((signal) => getAnalyticsSummary(signal), [], ready)
  const counts = summary.data?.students?.signal_counts

  const actions = [
    {
      title: 'Academic tutoring',
      count: counts?.mean_score_below_65,
      detail: 'Students with score pressure should receive a structured support plan and milestone tracking.',
    },
    {
      title: 'Instructor follow-up',
      count: counts?.risk_gt_0_70,
      detail: 'Immediate review should focus on high-risk students with strong behavioural decline.',
    },
    {
      title: 'Engagement support',
      count: counts?.total_clicks_below_220,
      detail: 'Students with lower resource interaction benefit from mentoring and activity nudges.',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intervention support"
        description="Educator-focused recommendations based on the current application logic and available risk signals."
      />

      {summary.error && <InlineError message={summary.error} onRetry={summary.retry} />}

      <div className="grid gap-4 md:grid-cols-3">
        {actions.map((action) => (
          <Panel key={action.title}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-white">{action.title}</h3>
              <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-1 text-xs text-blue-200">
                {formatCount(action.count)}
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-300">{action.detail}</p>
          </Panel>
        ))}
      </div>

      <p className="text-xs text-slate-400">
        Counts use the dashboard’s display thresholds (score below 65, risk above 70%, clicks below 220) over each student’s latest week.
      </p>
    </div>
  )
}

function ModelInfoPage({ backendMode }: { backendMode: BackendMode }) {
  // Works even when the model is unavailable: the API still reports why.
  const info = useAsync<ModelInfo>((signal) => getModelInfo(signal), [backendMode])
  const data = info.data
  const reference = data?.metrics.unverified_reference_results

  return (
    <div className="space-y-6">
      <PageHeader
        title="Model information and transparency"
        description="Details reported by the running API. Values that are not available are marked as such; nothing here is invented."
      />

      {info.error && <InlineError message={info.error} onRetry={info.retry} />}
      {info.loading && !data && <Skeleton className="h-64" />}

      {data && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel>
              <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Loaded model</p>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <MetricRow label="Status" value={data.model_available ? 'Available' : `Unavailable (${data.model_error ?? 'unknown'})`} />
                {data.model && (
                  <>
                    <MetricRow label="Model type" value={data.model.model_type} />
                    <MetricRow label="Trees" value={formatCount(data.model.n_estimators)} />
                    <MetricRow label="Input features" value={data.model.n_features.toString()} />
                    <MetricRow label="Model file" value={`${data.model.model_file_name} (${data.model.model_file_size_mb} MB)`} />
                  </>
                )}
                <MetricRow label="Target" value={data.dataset_label_definition} />
              </div>
            </Panel>

            <Panel>
              <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Feature inputs and runtime</p>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                <MetricRow label="Features" value={data.model ? data.model.feature_names.join(', ') : '—'} />
                <MetricRow label="Python" value={data.runtime.python} />
                <MetricRow label="scikit-learn" value={data.runtime.scikit_learn} />
                <MetricRow label="NumPy" value={data.runtime.numpy} />
                <MetricRow label="pandas" value={data.runtime.pandas} />
              </div>
            </Panel>
          </div>

          {data.model && data.model.load_warnings.length > 0 && (
            <Panel>
              <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Warnings while loading the model</p>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-amber-100">
                {data.model.load_warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel>
            <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Evaluation metrics</p>
            <div className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
              <p>
                <span className="text-white">Saved model:</span> {data.metrics.saved_model_metrics.status}. {data.metrics.saved_model_metrics.detail}
              </p>
              {reference && (
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
                  <div className="font-medium text-amber-100">Unverified reference results</div>
                  <p className="mt-1 text-slate-300">{reference.warning}</p>
                  <p className="mt-1 text-xs text-slate-400">Source: {reference.source_file}</p>
                  <div className="mt-3 space-y-2">
                    {reference.results ? (
                      reference.results.map((row) => (
                        <MetricRow key={row.model} label={row.model} value={`AUC ${row.auc.toFixed(4)}`} />
                      ))
                    ) : (
                      <p>No reference results file was found.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Known limitations</p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-300">
              {data.known_limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  )
}

function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <div className="mb-2 text-[11px] uppercase tracking-[0.32em] text-blue-200/75">StudyDrift</div>
      <h2 className="text-3xl font-semibold tracking-tight text-white">{title}</h2>
      <p className="mt-2 max-w-3xl text-sm text-slate-300">{description}</p>
    </div>
  )
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-white/10 bg-[#0b1729]/80 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.4)] ${className}`}>{children}</div>
}

function MetricCard({
  label,
  value,
  helper,
  tone = 'blue',
}: {
  label: string
  value: string
  helper: string
  tone?: 'blue' | 'amber' | 'violet' | 'orange'
}) {
  const palette = {
    blue: 'from-blue-500/15 to-blue-500/5 text-blue-100',
    amber: 'from-amber-500/15 to-amber-500/5 text-amber-100',
    violet: 'from-violet-500/15 to-violet-500/5 text-violet-100',
    orange: 'from-orange-500/15 to-orange-500/5 text-orange-100',
  }

  return (
    <div className={`rounded-3xl border border-white/10 bg-gradient-to-br ${palette[tone]} p-4`}>
      <div className="text-xs uppercase tracking-[0.28em] text-slate-300">{label}</div>
      <div className="mt-5 text-3xl font-semibold text-white">{value}</div>
      <div className="mt-2 text-sm text-slate-300">{helper}</div>
    </div>
  )
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3">
      <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{label}</div>
      <div className="mt-2 text-base font-medium text-white">{value}</div>
    </div>
  )
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-2 last:border-b-0 last:pb-0">
      <span className="text-slate-400">{label}</span>
      <span className="text-right text-slate-100">{value}</span>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  error,
  suffix,
  className = '',
}: {
  label: string
  value: number
  onChange: (value: number) => void
  error?: string
  suffix?: string
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-sm text-slate-300">{label}</span>
      <div className="relative">
        <input
          type="number"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-white outline-none transition focus:border-blue-400/60"
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-2.5 text-xs text-slate-400">{suffix}</span>}
      </div>
      {error && <span className="mt-1 block text-xs text-red-300">{error}</span>}
    </label>
  )
}

function RiskPill({ category }: { category: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium"
      style={{
        borderColor: `${riskPalette[category as RiskCategory]}55`,
        backgroundColor: `${riskPalette[category as RiskCategory]}15`,
        color: '#e2e8f0',
      }}
    >
      {category}
    </span>
  )
}

function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-100 transition hover:bg-white/10"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  )
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/10 bg-slate-950/40 p-8 text-center">
      <BookOpenText className="mx-auto mb-3 h-8 w-8 text-slate-400" />
      <h3 className="text-lg font-medium text-white">{title}</h3>
      <p className="mt-2 text-sm text-slate-300">{message}</p>
    </div>
  )
}

function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-white/5 ${className}`} />
}

function formatPercentage(value: number) {
  return `${(value * 100).toFixed(0)}%`
}

export default App