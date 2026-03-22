import { NextRequest, NextResponse } from 'next/server'
import { runBatch, refreshTrendCache } from '@/lib/batch'

export async function POST(req: NextRequest) {
  // GitHub Actions에서 호출 시 시크릿 토큰으로 인증
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.BATCH_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [batchResult] = await Promise.allSettled([runBatch(), refreshTrendCache()])
  const result = batchResult.status === 'fulfilled' ? batchResult.value : { sent: 0, skipped: 0 }

  return NextResponse.json({ ok: true, ...result })
}
