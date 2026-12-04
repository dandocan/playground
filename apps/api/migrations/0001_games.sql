-- Daily games: the game catalogue, daily puzzles and players' attempts.
-- The catalogue is source-agnostic: any provider can fill it (see docs/plans/clue-master/plan.md).

create extension if not exists pg_trgm;
create extension if not exists unaccent;

create table game (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_id text not null,
  name text not null,
  slug text not null,
  -- Lower-cased, unaccented name written by the importer; unaccent() is not immutable, so it cannot be indexed directly.
  search_name text not null,
  release_date date,
  summary text,
  developers text[] not null default '{}',
  publishers text[] not null default '{}',
  genres text[] not null default '{}',
  platforms text[] not null default '{}',
  themes text[] not null default '{}',
  game_modes text[] not null default '{}',
  perspectives text[] not null default '{}',
  franchises text[] not null default '{}',
  alt_names text[] not null default '{}',
  cover_url text,
  screenshot_urls text[] not null default '{}',
  popularity integer not null default 0,
  answer_eligible boolean not null default false,
  imported_at timestamptz not null default now(),
  unique (source, source_id)
);

create index game_search_name_trgm on game using gin (search_name gin_trgm_ops);
create index game_answer_eligible on game (id) where answer_eligible;

create table puzzle (
  id uuid primary key default gen_random_uuid(),
  mode text not null,
  puzzle_date date not null,
  game_id uuid not null references game (id),
  created_at timestamptz not null default now(),
  unique (mode, puzzle_date)
);

create index puzzle_game_id on puzzle (game_id);

create table attempt (
  id uuid primary key default gen_random_uuid(),
  puzzle_id uuid not null references puzzle (id) on delete cascade,
  -- Exactly one identity: a signed-in user or an anonymous browser.
  user_id text references "user" (id) on delete cascade,
  anon_id uuid,
  status text not null default 'playing' check (status in ('playing', 'won', 'lost')),
  guess_count integer not null default 0 check (guess_count >= 0),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((user_id is null) <> (anon_id is null)),
  unique (puzzle_id, user_id),
  unique (puzzle_id, anon_id)
);

create index attempt_user_id on attempt (user_id) where user_id is not null;
create index attempt_anon_id on attempt (anon_id) where anon_id is not null;
create index attempt_puzzle_status on attempt (puzzle_id, status);

create table guess (
  attempt_id uuid not null references attempt (id) on delete cascade,
  position integer not null check (position >= 1),
  -- Null for a skipped guess.
  game_id uuid references game (id),
  correct boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (attempt_id, position),
  unique (attempt_id, game_id)
);
