import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  // 24시간 이내 캐시 조회
  const since = new Date(Date.now() - 86400000).toISOString()
  const { data } = await supabase
    .from('trend_cache')
    .select('keywords, cached_at')
    .gte('cached_at', since)
    .order('cached_at', { ascending: false })
    .limit(1)
    .single()

  if (!data) return NextResponse.json({ keywords: [] })
  return NextResponse.json({ keywords: data.keywords, cached_at: data.cached_at })
}
