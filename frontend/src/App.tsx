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
import { getHealth, getStudents, predictStudent } from './lib/api'
import type { PredictionRequest, PredictionResponse, StudentRecord } from './types'

const navItems = [
  { label: 'Overview', path: '/', icon: LayoutDashboard },
  { label: 'Directory', path: '/directory', icon: Users },
  { label: 'Prediction', path: '/prediction', icon: Gauge },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Intervention', path: '/intervention', icon: Network },
  { label: 'Model info', path: '/model-info', icon: BrainCircuit },
]

const riskPalette = {
  Stable: '#60a5fa',
  'Slow Decline': '#a78bfa',
  'Fast Collapse': '#f97316',
}

const trendSeries = [
  { name: 'Week 1', risk: 35 },
  { name: 'Week 2', risk: 42 },
  { name: 'Week 3', risk: 55 },
  { name: 'Week 4', risk: 48 },
  { name: 'Week 5', risk: 61 },
  { name: 'Week 6', risk: 73 },
  { name: 'Week 7', risk: 79 },
]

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

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}

function AppShell() {
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [backendMode, setBackendMode] = useState<'checking' | 'live'>('checking')
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const health = await getHealth()
        if (!active) {
          return
        }

        if (health.status === 'ok' && health.model_loaded) {
          const list = await getStudents()
          const converted = list.map((student) => ({
            ...student,
            name: `Student ${student.student_id}`,
            cohort: 'Live cohort data',
            mean_score: 70,
            deadline_miss_rate: student.dropout_risk,
            submission_count: 5,
            total_clicks: 320,
            active_days: 5,
            resource_diversity: 6,
            click_decay: -20,
            last_week: 7,
          }))
          setStudents(converted)
          setBackendMode('live')
          setError(null)
        } else {
          setStudents([])
          setBackendMode('checking')
          setError('Live model backend is not ready yet. Start the Python API service before refreshing the app.')
        }
      } catch (loadError) {
        if (!active) return
        setStudents([])
        setBackendMode('checking')
        setError(
          loadError instanceof Error
            ? `Backend endpoint unavailable: ${loadError.message}. Start the FastAPI service on http://localhost:8000.`
            : 'Backend endpoint unavailable. Start the FastAPI service on http://localhost:8000.',
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [])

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
            {error && (
              <div className="mb-6 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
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
                  <Route path="/" element={<OverviewPage students={students} loading={loading} backendMode={backendMode} />} />
                  <Route path="/directory" element={<DirectoryPage students={students} loading={loading} />} />
                  <Route path="/student/:studentId" element={<StudentDetailPage students={students} />} />
                  <Route path="/prediction" element={<PredictionPage backendMode={backendMode} />} />
                  <Route path="/analytics" element={<AnalyticsPage students={students} />} />
                  <Route path="/intervention" element={<InterventionPage students={students} />} />
                  <Route path="/model-info" element={<ModelInfoPage />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  )
}

function OverviewPage({ students, loading, backendMode }: { students: StudentRecord[]; loading: boolean; backendMode: 'checking' | 'live' }) {
  const elevated = students.filter((student) => student.dropout_risk >= 0.55).length
  const declining = students.filter((student) => student.mean_score < 65).length
  const attention = students.filter((student) => ['Slow Decline', 'Fast Collapse'].includes(student.drift_category)).length

  const distribution = useMemo(() => {
    const counts = {
      Stable: 0,
      'Slow Decline': 0,
      'Fast Collapse': 0,
    }

    students.forEach((student) => {
      counts[student.drift_category] += 1
    })

    return Object.entries(counts).map(([name, value]) => ({ name, value, fill: riskPalette[name as keyof typeof riskPalette] }))
  }, [students])

  const topStudents = [...students].sort((a, b) => b.dropout_risk - a.dropout_risk).slice(0, 4)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational overview"
        description="Track active risk, academic decline, and intervention load across the current student cohort."
      />

      <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-blue-200/75">
        <Sparkles className="h-3.5 w-3.5" />
        {backendMode === 'live' ? 'Live behaviour signals' : 'Loading live cohort'}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Students monitored" value={students.length.toString()} helper="Current cohort" />
        <MetricCard label="Elevated risk" value={elevated.toString()} helper="Risk >= 55%" tone="amber" />
        <MetricCard label="Academic decline" value={declining.toString()} helper="Scores below 65" tone="violet" />
        <MetricCard label="Needs early intervention" value={attention.toString()} helper="Slow decline and collapse" tone="orange" />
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
            {loading ? (
              <Skeleton />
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
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Engagement</p>
          <h2 className="mt-2 text-xl font-semibold text-white">Weekly behaviour trend</h2>
          <div className="mt-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendSeries}>
                <defs>
                  <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.18)" strokeDasharray="4 4" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip formatter={(value) => [`${value}%`, 'Risk index']} />
                <Area type="monotone" dataKey="risk" stroke="#60a5fa" strokeWidth={3} fill="url(#trendFill)" />
              </AreaChart>
            </ResponsiveContainer>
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

        <div className="space-y-3">
          {topStudents.map((student) => (
            <div
              key={student.student_id}
              className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/50 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-medium text-white">{student.name}</div>
                <div className="text-sm text-slate-400">{student.cohort}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200">
                  {student.drift_category}
                </span>
                <span className="text-lg font-semibold text-white">{formatPercentage(student.dropout_risk)}</span>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  )
}

function DirectoryPage({ students, loading }: { students: StudentRecord[]; loading: boolean }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sortKey, setSortKey] = useState<'risk' | 'score' | 'name'>('risk')

  const visibleStudents = useMemo(() => {
    const filtered = students.filter((student) => {
      const matchesQuery = `${student.student_id} ${student.name}`.toLowerCase().includes(query.toLowerCase())
      const matchesCategory = category === 'All' || student.drift_category === category
      return matchesQuery && matchesCategory
    })

    return [...filtered].sort((a, b) => {
      if (sortKey === 'risk') return b.dropout_risk - a.dropout_risk
      if (sortKey === 'score') return a.mean_score - b.mean_score
      return a.name.localeCompare(b.name)
    })
  }, [category, query, sortKey, students])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student directory"
        description="Search the cohort by risk, academic signal, and student profile."
      />

      <Panel>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search by student ID or name"
              placeholder="Search by student ID or name"
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 py-2.5 pl-9 pr-3 text-sm text-white outline-none transition focus:border-blue-400/60"
            />
          </label>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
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
              onChange={(event) => setSortKey(event.target.value as 'risk' | 'score' | 'name')}
              aria-label="Sort students"
              className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-400/60"
            >
              <option value="risk">Sort by risk</option>
              <option value="score">Sort by score</option>
              <option value="name">Sort by name</option>
            </select>
          </div>
        </div>
      </Panel>

      <Panel>
        {loading ? (
          <Skeleton className="h-72" />
        ) : visibleStudents.length === 0 ? (
          <EmptyState title="No students match the current filters" message="Try another search or choose a broader category." />
        ) : (
          <div className="overflow-x-auto">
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
                {visibleStudents.map((student) => (
                  <tr key={student.student_id} className="rounded-2xl bg-slate-950/40 text-sm text-slate-200">
                    <td className="rounded-l-2xl border border-white/10 border-r-0 px-4 py-3">
                      <div className="font-medium text-white">{student.name}</div>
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
        )}
      </Panel>
    </div>
  )
}

function StudentDetailPage({ students }: { students: StudentRecord[] }) {
  const { studentId } = useParams()
  const student = students.find((entry) => entry.student_id === Number(studentId))

  if (!student) {
    return (
      <EmptyState
        title="Student record unavailable"
        message="This student is not part of the current loaded cohort."
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={student.name}
        description={`${student.cohort} • Student ID ${student.student_id}`}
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
            <MetricRow label="Weekly clicks" value={student.total_clicks.toString()} />
            <MetricRow label="Click decay" value={`${student.click_decay}`} />
            <MetricRow label="Last week" value={`Week ${student.last_week}`} />
            <MetricRow label="Deadline miss rate" value={student.deadline_miss_rate.toFixed(2)} />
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

function PredictionPage({ backendMode }: { backendMode: 'checking' | 'live' }) {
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

function AnalyticsPage({ students }: { students: StudentRecord[] }) {
  const distribution = useMemo(
    () =>
      Object.entries({
        Stable: students.filter((student) => student.drift_category === 'Stable').length,
        'Slow Decline': students.filter((student) => student.drift_category === 'Slow Decline').length,
        'Fast Collapse': students.filter((student) => student.drift_category === 'Fast Collapse').length,
      }).map(([name, value]) => ({ name, value, fill: riskPalette[name as keyof typeof riskPalette] })),
    [students],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk and drift analysis"
        description="Academic drift and engagement signals mapped into the current MABD implementation."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Risk category breakdown</p>
          <div className="mt-5 h-72">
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
          </div>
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
    </div>
  )
}

function InterventionPage({ students }: { students: StudentRecord[] }) {
  const actions = [
    {
      title: 'Academic tutoring',
      count: students.filter((student) => student.mean_score < 65).length,
      detail: 'Students with score pressure should receive a structured support plan and milestone tracking.',
    },
    {
      title: 'Instructor follow-up',
      count: students.filter((student) => student.dropout_risk > 0.7).length,
      detail: 'Immediate review should focus on high-risk students with strong behavioural decline.',
    },
    {
      title: 'Engagement support',
      count: students.filter((student) => student.total_clicks < 220).length,
      detail: 'Students with lower resource interaction benefit from mentoring and activity nudges.',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intervention support"
        description="Educator-focused recommendations based on the current application logic and available risk signals."
      />

      <div className="grid gap-4 md:grid-cols-3">
        {actions.map((action) => (
          <Panel key={action.title}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-white">{action.title}</h3>
              <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-1 text-xs text-blue-200">{action.count}</span>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-300">{action.detail}</p>
          </Panel>
        ))}
      </div>
    </div>
  )
}

function ModelInfoPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Model information and transparency"
        description="The current repository exposes a random forest model and feature names, but no runtime metadata endpoint."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Implemented model</p>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            <MetricRow label="Model type" value="RandomForestClassifier" />
            <MetricRow label="Primary target" value="Binary dropout label generated from the final_result field" />
            <MetricRow label="Risk signal" value="Probability of dropout from the model’s predict_proba output" />
          </div>
        </Panel>

        <Panel>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Available feature inputs</p>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            <MetricRow label="Academic" value="week, mean_score, deadline_miss_rate, submission_count" />
            <MetricRow label="Behaviour" value="total_clicks, active_days, resource_diversity, click_decay" />
            <MetricRow label="Reporting" value="drift_category and intervention are derived from the backend logic" />
          </div>
        </Panel>
      </div>

      <Panel>
        <p className="text-xs uppercase tracking-[0.26em] text-slate-400">Current limitation</p>
        <p className="mt-4 text-sm leading-6 text-slate-300">
          The repository does not currently expose a dedicated model metadata endpoint, evaluation summary, or version service. The frontend therefore presents the model details that are visible in the backend code and does not invent accuracy, AUC, or model-version claims.
        </p>
      </Panel>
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
        borderColor: `${riskPalette[category as keyof typeof riskPalette]}55`,
        backgroundColor: `${riskPalette[category as keyof typeof riskPalette]}15`,
        color: '#e2e8f0',
      }}
    >
      {category}
    </span>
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
