// Provider-independent parts of the catalogue import. A provider turns its own API into the
// normalised records described by `GameRecord` (see lib.d.mts); everything here works on those.

// An answer must have every field the clues and screenshots need.
export const MIN_SCREENSHOTS = 3;

// Lower-cased, without accents or punctuation. Used for the autocomplete column, and the API
// must normalise the player's query the same way before matching.
// Only the Combining Diacritical Marks block is stripped (é, ö, ñ). Other marks, such as the
// Japanese voiced-sound marks, change the letter and are kept.
export function normaliseName(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]+/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();
}

export function isAnswerEligible(record, minPopularity) {
  return Boolean(
    record.answer_candidate &&
      record.popularity >= minPopularity &&
      record.release_date &&
      record.summary &&
      record.cover_url &&
      record.screenshot_urls.length >= MIN_SCREENSHOTS &&
      record.developers.length > 0 &&
      record.publishers.length > 0 &&
      record.genres.length > 0 &&
      record.platforms.length > 0,
  );
}

const COLUMNS = [
  ["source", "text"],
  ["source_id", "text"],
  ["name", "text"],
  ["slug", "text"],
  ["search_name", "text"],
  ["release_date", "date"],
  ["summary", "text"],
  ["developers", "text[]"],
  ["publishers", "text[]"],
  ["genres", "text[]"],
  ["platforms", "text[]"],
  ["themes", "text[]"],
  ["game_modes", "text[]"],
  ["perspectives", "text[]"],
  ["franchises", "text[]"],
  ["alt_names", "text[]"],
  ["cover_url", "text"],
  ["screenshot_urls", "text[]"],
  ["popularity", "integer"],
  ["answer_eligible", "boolean"],
];
const names = COLUMNS.map(([name]) => name).join(", ");
const definition = COLUMNS.map(([name, type]) => `${name} ${type}`).join(", ");
const updates = COLUMNS.filter(([name]) => name !== "source" && name !== "source_id")
  .map(([name]) => `${name} = excluded.${name}`)
  .join(", ");

const UPSERT = `
  insert into game (${names}, imported_at)
  select ${names}, now() from jsonb_to_recordset($1::jsonb) as r(${definition})
  on conflict (source, source_id) do update set ${updates}, imported_at = now()`;

// Writes one page of records in a single statement. Safe to repeat: rows are matched on
// (source, source_id), so a rerun refreshes them instead of duplicating them.
export async function upsertGames(client, records, { answerMinPopularity }) {
  const rows = new Map();
  for (const record of records) {
    const { answer_candidate: _candidate, ...columns } = record;
    rows.set(record.source_id, {
      ...columns,
      search_name: normaliseName(record.name),
      answer_eligible: isAnswerEligible(record, answerMinPopularity),
    });
  }
  const values = [...rows.values()];
  if (values.length > 0) await client.query(UPSERT, [JSON.stringify(values)]);
  return {
    written: values.length,
    eligible: values.filter((row) => row.answer_eligible).length,
  };
}
