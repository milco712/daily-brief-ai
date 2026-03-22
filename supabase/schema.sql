-- Daily Brief AI - Database Schema

-- Subscribers: 구독자 정보
create table if not exists subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  newsletter_time time not null default '08:00:00',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Keywords: 구독자별 관심 키워드 (최대 10개)
create table if not exists keywords (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references subscribers(id) on delete cascade,
  keyword_text text not null,
  created_at timestamptz not null default now(),
  unique(subscriber_id, keyword_text)
);

-- Sources: 구독자별 소스 활성화 설정
create table if not exists sources (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references subscribers(id) on delete cascade,
  source_name text not null, -- HackerNews | Reddit | DevTo | GitHubTrending
  is_active boolean not null default true,
  unique(subscriber_id, source_name)
);

-- Articles: 수집된 아티클 (중복 방지)
create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  url text unique not null,
  title text not null,
  summary_ko text,
  upvotes integer not null default 0,
  collected_at timestamptz not null default now()
);

-- SentLogs: 발송 이력 (중복 발송 방지)
create table if not exists sent_logs (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references subscribers(id) on delete cascade,
  sent_at timestamptz not null default now(),
  status text not null, -- success | failed | empty
  article_ids uuid[] default '{}'
);

-- TrendCache: AI 추천 키워드 24시간 캐시
create table if not exists trend_cache (
  id uuid primary key default gen_random_uuid(),
  keywords jsonb not null,
  cached_at timestamptz not null default now()
);

-- 오래된 아티클 자동 정리 (30일 이상)
create index if not exists idx_articles_collected_at on articles(collected_at);
-- 발송 이력 조회 최적화
create index if not exists idx_sent_logs_subscriber_sent on sent_logs(subscriber_id, sent_at);
-- 이메일 조회 최적화
create index if not exists idx_subscribers_email on subscribers(email);
