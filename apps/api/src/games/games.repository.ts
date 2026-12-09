import { Inject, Injectable } from '@nestjs/common';
import pg from 'pg';
import { DATABASE_POOL } from '../database/database.module.js';
import { MAX_GUESSES } from './clues.js';
import { evaluateGuess } from './guess-rules.js';
import { normaliseName } from './normalise-name.js';
import type {
  AttemptRow,
  GameRow,
  GuessInput,
  HistoryRow,
  OutcomeCount,
  Player,
  PuzzleRow,
  RecordResult,
} from './types.js';

export type SearchHit = { id: string; name: string; year: number | null };

const GAME_COLUMNS = `g.id as game_id, g.name, g.release_date::text as release_date, g.summary,
  g.developers, g.publishers, g.genres, g.platforms, g.themes, g.game_modes, g.perspectives,
  g.franchises, g.alt_names, g.cover_url, g.screenshot_urls`;

// Games are not repeated within this many days.
const NO_REPEAT_DAYS = 365;
const SEARCH_LIMIT = 8;

type Identity = { column: 'user_id' | 'anon_id'; id: string };

function identity(player: Player): Identity | null {
  if (player.kind === 'user') return { column: 'user_id', id: player.id };
  if (player.kind === 'anon') return { column: 'anon_id', id: player.id };
  return null;
}

const year = (date: string | null) => (date ? Number(date.slice(0, 4)) : null);

function toGame(row: Record<string, any>): GameRow {
  return {
    id: row.game_id,
    name: row.name,
    releaseDate: row.release_date,
    summary: row.summary,
    developers: row.developers,
    publishers: row.publishers,
    genres: row.genres,
    platforms: row.platforms,
    themes: row.themes,
    gameModes: row.game_modes,
    perspectives: row.perspectives,
    franchises: row.franchises,
    altNames: row.alt_names,
    coverUrl: row.cover_url,
    screenshotUrls: row.screenshot_urls,
  };
}

// All SQL for the daily games. Keeps game rules out of the queries: the one rule that has to run
// under a row lock (evaluateGuess) is a pure function.
@Injectable()
export class GamesRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {}

  // Today's puzzle, created on first request. Concurrent requests race on the unique
  // (mode, puzzle_date) key, so exactly one puzzle exists and everyone reads the same row.
  async getOrCreatePuzzle(mode: string, date: string): Promise<PuzzleRow | null> {
    const existing = await this.findPuzzle(mode, date);
    if (existing) return existing;

    // Prefer a game that has not been used recently; fall back to any answer if they all have.
    for (const excludeRecent of [true, false]) {
      await this.pool.query(
        `insert into puzzle (mode, puzzle_date, game_id)
         select $1, $2::date, g.id from game g
         where g.answer_eligible
           and (not $3 or not exists (
             select 1 from puzzle p
             where p.game_id = g.id and p.mode = $1 and p.puzzle_date > $2::date - $4::int))
         order by random() limit 1
         on conflict (mode, puzzle_date) do nothing`,
        [mode, date, excludeRecent, NO_REPEAT_DAYS],
      );
      const created = await this.findPuzzle(mode, date);
      if (created) return created;
    }
    return null;
  }

  private async findPuzzle(mode: string, date: string): Promise<PuzzleRow | null> {
    const { rows } = await this.pool.query(
      `select p.id, p.mode, p.puzzle_date::text as puzzle_date, ${GAME_COLUMNS}
       from puzzle p join game g on g.id = p.game_id
       where p.mode = $1 and p.puzzle_date = $2::date`,
      [mode, date],
    );
    const row = rows[0];
    return row
      ? { id: row.id, mode: row.mode, puzzleDate: row.puzzle_date, game: toGame(row) }
      : null;
  }

  // Pictures for the puzzle's game, looked up by puzzle id for the image route.
  async getPuzzleImages(
    puzzleId: string,
  ): Promise<{ coverUrl: string | null; screenshotUrls: string[] } | null> {
    const { rows } = await this.pool.query(
      `select g.cover_url, g.screenshot_urls from puzzle p join game g on g.id = p.game_id
       where p.id = $1`,
      [puzzleId],
    );
    return rows[0]
      ? { coverUrl: rows[0].cover_url, screenshotUrls: rows[0].screenshot_urls }
      : null;
  }

  async getAttempt(puzzleId: string, player: Player): Promise<AttemptRow | null> {
    const who = identity(player);
    if (!who) return null;
    const { rows } = await this.pool.query(
      `select id, status, guess_count from attempt where puzzle_id = $1 and ${who.column} = $2`,
      [puzzleId, who.id],
    );
    if (!rows[0]) return null;

    const guesses = await this.pool.query(
      `select gu.position, gu.game_id, g.name, g.release_date::text as release_date, gu.correct
       from guess gu left join game g on g.id = gu.game_id
       where gu.attempt_id = $1 order by gu.position`,
      [rows[0].id],
    );
    return {
      id: rows[0].id,
      status: rows[0].status,
      guessCount: rows[0].guess_count,
      guesses: guesses.rows.map((row) => ({
        position: row.position,
        gameId: row.game_id,
        name: row.name,
        releaseDate: row.release_date,
        correct: row.correct,
      })),
    };
  }

  // Records one guess under a row lock on the attempt, so two requests for the same player
  // (a double click, two tabs) cannot both claim the same guess number.
  async recordGuess(args: {
    puzzleId: string;
    player: Exclude<Player, { kind: 'none' }>;
    answerGameId: string;
    input: GuessInput;
  }): Promise<RecordResult> {
    const who = identity(args.player) as Identity;
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query(
        `insert into attempt (puzzle_id, ${who.column}) values ($1, $2) on conflict do nothing`,
        [args.puzzleId, who.id],
      );
      const { rows } = await client.query(
        `select id, status, guess_count from attempt
         where puzzle_id = $1 and ${who.column} = $2 for update`,
        [args.puzzleId, who.id],
      );
      const attempt = rows[0];

      if (args.input.gameId) {
        const known = await client.query('select 1 from game where id = $1', [
          args.input.gameId,
        ]);
        if (known.rowCount === 0) {
          await client.query('rollback');
          return { status: 'rejected', reason: 'unknown-game' };
        }
      }
      const earlier = await client.query(
        'select game_id from guess where attempt_id = $1 and game_id is not null',
        [attempt.id],
      );
      const decision = evaluateGuess({
        status: attempt.status,
        guessCount: attempt.guess_count,
        guessedGameIds: earlier.rows.map((row) => row.game_id),
        answerGameId: args.answerGameId,
        input: args.input,
        maxGuesses: MAX_GUESSES,
      });
      if (!decision.ok) {
        // Keep the attempt row a first (rejected) request may have created; it is harmless.
        await client.query('commit');
        return { status: 'rejected', reason: decision.reason };
      }

      await client.query(
        'insert into guess (attempt_id, position, game_id, correct) values ($1, $2, $3, $4)',
        [attempt.id, decision.position, args.input.gameId, decision.correct],
      );
      await client.query(
        `update attempt set guess_count = $2, status = $3::text,
           finished_at = case when $3::text = 'playing' then null else now() end
         where id = $1`,
        [attempt.id, decision.position, decision.status],
      );
      await client.query('commit');
      return { status: 'recorded' };
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async getOutcomeCounts(puzzleId: string): Promise<OutcomeCount[]> {
    const { rows } = await this.pool.query(
      `select status, guess_count, count(*)::int as count from attempt
       where puzzle_id = $1 and status <> 'playing' group by status, guess_count`,
      [puzzleId],
    );
    return rows.map((row) => ({
      status: row.status,
      guessCount: row.guess_count,
      count: row.count,
    }));
  }

  async getHistory(mode: string, player: Player): Promise<HistoryRow[]> {
    const who = identity(player);
    if (!who) return [];
    const { rows } = await this.pool.query(
      `select p.puzzle_date::text as date, a.status, a.guess_count
       from attempt a join puzzle p on p.id = a.puzzle_id
       where a.${who.column} = $1 and p.mode = $2 and a.status <> 'playing'
       order by p.puzzle_date`,
      [who.id, mode],
    );
    return rows.map((row) => ({
      date: row.date,
      status: row.status,
      guessCount: row.guess_count,
    }));
  }

  // Moves an anonymous browser's attempts to the account it just signed in to. Where the
  // account already played that puzzle, the account's attempt wins and the anonymous one is dropped.
  async claimAnonymous(userId: string, anonId: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query(
        `update attempt a set user_id = $1, anon_id = null
         where a.anon_id = $2 and not exists (
           select 1 from attempt b where b.puzzle_id = a.puzzle_id and b.user_id = $1)`,
        [userId, anonId],
      );
      await client.query('delete from attempt where anon_id = $1', [anonId]);
      await client.query('commit');
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  // Autocomplete. Exact matches first, then names starting with the query, then names with a
  // word starting with it, then fuzzy (trigram) matches. Within the first three the most popular
  // game wins (typing "zelda" should offer the famous one first); fuzzy matches rank by similarity.
  async searchGames(query: string): Promise<SearchHit[]> {
    const q = normaliseName(query);
    if (q.length < 2) return [];
    const { rows } = await this.pool.query(
      `select id, name, release_date::text as release_date from (
         select *, case
             when search_name = $1::text then 0
             when search_name like $1::text || '%' then 1
             when search_name like '% ' || $1::text || '%' then 2
             else 3 end as tier
         from game
         where search_name like $1::text || '%' or search_name like '% ' || $1::text || '%'
            or search_name % $1::text
       ) matches
       order by tier,
                (case when tier = 3 then similarity(search_name, $1::text) else 0 end) desc,
                popularity desc
       limit ${SEARCH_LIMIT}`,
      [q],
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      year: year(row.release_date),
    }));
  }
}
