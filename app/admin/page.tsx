'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

const ALL_SOURCES = ['HackerNews', 'Reddit', 'DevTo', 'GitHubTrending']

interface Subscriber {
  id: string
  email: string
  newsletter_time: string
  is_active: boolean
  created_at: string
  keywords: string[]
  sources: { source_name: string; is_active: boolean }[]
  last_sent: string | null
  last_status: string | null
}

interface EditState {
  email: string
  newsletter_time: string
  is_active: boolean
  keywords: string[]
  activeSources: string[]
  keywordInput: string
  saving: boolean
  error: string
}

function EditPanel({
  subscriber,
  secret,
  onSave,
  onClose,
}: {
  subscriber: Subscriber
  secret: string
  onSave: (updated: Subscriber) => void
  onClose: () => void
}) {
  const [form, setForm] = useState<EditState>({
    email: subscriber.email,
    newsletter_time: subscriber.newsletter_time,
    is_active: subscriber.is_active,
    keywords: [...subscriber.keywords],
    activeSources: subscriber.sources.filter((s) => s.is_active).map((s) => s.source_name),
    keywordInput: '',
    saving: false,
    error: '',
  })

  function addKeyword() {
    const trimmed = form.keywordInput.trim()
    if (!trimmed || form.keywords.includes(trimmed) || form.keywords.length >= 10) return
    setForm((f) => ({ ...f, keywords: [...f.keywords, trimmed], keywordInput: '' }))
  }

  function removeKeyword(k: string) {
    setForm((f) => ({ ...f, keywords: f.keywords.filter((kw) => kw !== k) }))
  }

  function toggleSource(src: string) {
    setForm((f) => ({
      ...f,
      activeSources: f.activeSources.includes(src)
        ? f.activeSources.filter((s) => s !== src)
        : [...f.activeSources, src],
    }))
  }

  async function handleSave() {
    setForm((f) => ({ ...f, saving: true, error: '' }))
    try {
      const res = await fetch(`/api/admin?secret=${encodeURIComponent(secret)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: subscriber.id,
          email: form.email,
          newsletter_time: form.newsletter_time,
          is_active: form.is_active,
          keywords: form.keywords,
          sources: form.activeSources,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      onSave({
        ...subscriber,
        email: form.email,
        newsletter_time: form.newsletter_time,
        is_active: form.is_active,
        keywords: form.keywords,
        sources: ALL_SOURCES.map((s) => ({ source_name: s, is_active: form.activeSources.includes(s) })),
      })
    } catch (err) {
      setForm((f) => ({ ...f, error: err instanceof Error ? err.message : '저장 실패', saving: false }))
    }
  }

  return (
    <>
      {/* 배경 오버레이 */}
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />

      {/* 패널 */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
        {/* 패널 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-bold text-gray-800">구독자 수정</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* 이메일 */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">이메일</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          {/* 발송 시간 */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">발송 시간 (KST)</label>
            <input
              type="time"
              value={form.newsletter_time.slice(0, 5)}
              onChange={(e) => setForm((f) => ({ ...f, newsletter_time: e.target.value + ':00' }))}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          {/* 발송 상태 */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">발송 상태</label>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, is_active: !f.is_active }))}
              className={`flex items-center gap-2 text-sm rounded-full px-4 py-1.5 border font-medium transition ${
                form.is_active
                  ? 'bg-green-50 border-green-300 text-green-700'
                  : 'bg-gray-100 border-gray-200 text-gray-500'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${form.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
              {form.is_active ? '발송 중' : '발송 멈춤'}
            </button>
          </div>

          {/* 키워드 */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              키워드 ({form.keywords.length}/10)
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={form.keywordInput}
                onChange={(e) => setForm((f) => ({ ...f, keywordInput: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                placeholder="키워드 입력 후 Enter"
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <button
                type="button"
                onClick={addKeyword}
                className="bg-indigo-100 text-indigo-600 rounded-lg px-3 py-2 text-sm font-medium hover:bg-indigo-200 transition"
              >
                추가
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.keywords.map((k) => (
                <span key={k} className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs rounded-full px-2.5 py-1">
                  {k}
                  <button type="button" onClick={() => removeKeyword(k)} className="text-indigo-400 hover:text-indigo-600">×</button>
                </span>
              ))}
            </div>
          </div>

          {/* 소스 */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">정보 소스</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_SOURCES.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => toggleSource(src)}
                  className={`text-xs rounded-lg px-3 py-2 border transition ${
                    form.activeSources.includes(src)
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-medium'
                      : 'bg-white border-gray-200 text-gray-400'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          {form.error && <p className="text-red-500 text-sm">{form.error}</p>}
        </div>

        {/* 저장 버튼 */}
        <div className="px-6 py-4 border-t border-gray-100">
          <button
            onClick={handleSave}
            disabled={form.saving}
            className="w-full bg-indigo-500 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-indigo-600 transition disabled:opacity-50"
          >
            {form.saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>
    </>
  )
}

function AdminContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const secretParam = searchParams.get('secret') ?? ''

  const [secret, setSecret] = useState(secretParam)
  const [subscribers, setSubscribers] = useState<Subscriber[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Subscriber | null>(null)

  useEffect(() => {
    if (secretParam) fetchSubscribers(secretParam)
  }, [secretParam])

  async function fetchSubscribers(s: string) {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin?secret=${encodeURIComponent(s)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSubscribers(data.subscribers)
    } catch (err) {
      setError(err instanceof Error ? err.message : '불러오기 실패')
    } finally {
      setLoading(false)
    }
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    router.replace(`/admin?secret=${encodeURIComponent(secret)}`)
    fetchSubscribers(secret)
  }

  async function toggleActive(id: string, current: boolean) {
    await fetch(`/api/admin?secret=${encodeURIComponent(secret)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, is_active: !current }),
    })
    setSubscribers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, is_active: !current } : s))
    )
  }

  async function deleteSubscriber(id: string, email: string) {
    if (!confirm(`${email} 구독자를 삭제할까요?`)) return
    await fetch(`/api/admin?secret=${encodeURIComponent(secret)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setSubscribers((prev) => prev.filter((s) => s.id !== id))
  }

  function handleSaved(updated: Subscriber) {
    setSubscribers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
    setEditing(null)
  }

  const filtered = subscribers.filter(
    (s) =>
      s.email.toLowerCase().includes(search.toLowerCase()) ||
      s.keywords.some((k) => k.toLowerCase().includes(search.toLowerCase()))
  )

  const activeCount = subscribers.filter((s) => s.is_active).length

  if (!secretParam) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <form onSubmit={handleLogin} className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm space-y-4">
          <h1 className="text-xl font-bold text-gray-800">관리자 접속</h1>
          <input
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="BATCH_SECRET 입력"
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            className="w-full bg-indigo-500 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-indigo-600 transition"
          >
            접속
          </button>
        </form>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">구독자 관리</h1>
            <p className="text-sm text-gray-400 mt-1">
              전체 {subscribers.length}명 · 발송 중 {activeCount}명 · 멈춤 {subscribers.length - activeCount}명
            </p>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이메일 또는 키워드 검색"
            className="border border-gray-200 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 w-64"
          />
        </div>

        {loading && <div className="text-center text-gray-400 py-20">불러오는 중...</div>}
        {error && <div className="text-red-500 text-sm mb-4">{error}</div>}

        {!loading && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">이메일</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">키워드</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">소스</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">발송 시간</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">마지막 발송</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">상태</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-gray-400 py-12">구독자가 없습니다.</td>
                  </tr>
                )}
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 font-medium text-gray-800">{s.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.keywords.length === 0 ? (
                          <span className="text-gray-300">없음</span>
                        ) : (
                          s.keywords.map((k) => (
                            <span key={k} className="bg-indigo-50 text-indigo-600 text-xs rounded-full px-2 py-0.5">{k}</span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.sources.filter((src) => src.is_active).map((src) => (
                          <span key={src.source_name} className="bg-gray-100 text-gray-500 text-xs rounded-full px-2 py-0.5">
                            {src.source_name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{s.newsletter_time.slice(0, 5)}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {s.last_sent ? (
                        <div>
                          <div>{new Date(s.last_sent).toLocaleDateString('ko-KR')}</div>
                          <div className={s.last_status === 'success' ? 'text-green-500' : s.last_status === 'empty' ? 'text-yellow-500' : 'text-red-400'}>
                            {s.last_status === 'success' ? '성공' : s.last_status === 'empty' ? '소식없음' : '실패'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-300">미발송</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleActive(s.id, s.is_active)}
                        className={`text-xs rounded-full px-3 py-1 border font-medium transition ${
                          s.is_active
                            ? 'bg-green-50 border-green-200 text-green-600'
                            : 'bg-gray-100 border-gray-200 text-gray-400'
                        }`}
                      >
                        {s.is_active ? '발송 중' : '멈춤'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setEditing(s)}
                          className="text-xs text-indigo-500 hover:text-indigo-700 transition font-medium"
                        >
                          수정
                        </button>
                        <button
                          onClick={() => deleteSubscriber(s.id, s.email)}
                          className="text-xs text-red-400 hover:text-red-600 transition"
                        >
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 편집 패널 */}
      {editing && (
        <EditPanel
          subscriber={editing}
          secret={secret}
          onSave={handleSaved}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  )
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-gray-400">불러오는 중...</div>}>
      <AdminContent />
    </Suspense>
  )
}
