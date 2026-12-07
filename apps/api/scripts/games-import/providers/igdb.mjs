// IGDB (via a free Twitch developer account). Free for non-commercial use only; see the
// "Going commercial later" section of docs/plans/clue-master/plan.md before monetising.

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const API_URL = "https://api.igdb.com/v4/games";
const IMAGE_URL = "https://images.igdb.com/igdb/image/upload";

// IGDB allows 4 requests per second; stay below it.
const MIN_REQUEST_GAP_MS = 350;
const PAGE_SIZE = 500;
const MAX_ATTEMPTS = 5;

// game_type: 0 Main Game, 8 Remake, 9 Remaster, 10 Expanded Game. Only main games and remakes can
// be the daily answer: a remaster ("Skyrim - Special Edition") looks identical to its original, so
// a player guessing the original would be marked wrong. All four types can be guessed.
// DLC, editions (version_parent) and the like are left out entirely.
const GUESSABLE_TYPES = [0, 8, 9, 10];
const ANSWER_TYPES = new Set([0, 8]);

const FIELDS = [
  "name",
  "slug",
  "first_release_date",
  "summary",
  "total_rating_count",
  "game_type",
  "genres.name",
  "platforms.name",
  "themes.name",
  "game_modes.name",
  "player_perspectives.name",
  "franchises.name",
  "collections.name",
  "alternative_names.name",
  "cover.image_id",
  "screenshots.image_id",
  "involved_companies.developer",
  "involved_companies.publisher",
  "involved_companies.company.name",
].join(",");

const unique = (values) => [...new Set(values.filter(Boolean))];
const names = (items) => unique((items ?? []).map((item) => item.name));
const companies = (items, role) =>
  unique((items ?? []).filter((item) => item[role]).map((item) => item.company?.name));

// Maps one IGDB game to the normalised record. The order of publishers and platforms is kept as
// IGDB returns it; clue building decides how many to show.
export function toRecord(raw) {
  return {
    source: "igdb",
    source_id: String(raw.id),
    name: raw.name,
    slug: raw.slug ?? String(raw.id),
    release_date: raw.first_release_date
      ? new Date(raw.first_release_date * 1000).toISOString().slice(0, 10)
      : null,
    summary: raw.summary?.trim() || null,
    developers: companies(raw.involved_companies, "developer"),
    publishers: companies(raw.involved_companies, "publisher"),
    genres: names(raw.genres),
    platforms: names(raw.platforms),
    themes: names(raw.themes),
    game_modes: names(raw.game_modes),
    perspectives: names(raw.player_perspectives),
    franchises: unique([...names(raw.franchises), ...names(raw.collections)]),
    alt_names: names(raw.alternative_names).slice(0, 20),
    cover_url: raw.cover?.image_id ? `${IMAGE_URL}/t_cover_big/${raw.cover.image_id}.jpg` : null,
    screenshot_urls: unique((raw.screenshots ?? []).map((shot) => shot.image_id)).map(
      (id) => `${IMAGE_URL}/t_1080p/${id}.jpg`,
    ),
    popularity: raw.total_rating_count ?? 0,
    answer_candidate: ANSWER_TYPES.has(raw.game_type),
  };
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getToken({ clientId, clientSecret, fetchImpl }) {
  const response = await fetchImpl(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
  });
  if (!response.ok) {
    throw new Error(`Twitch token request failed (${response.status}). Check TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET.`);
  }
  return (await response.json()).access_token;
}

export const igdb = {
  source: "igdb",
  requiredEnv: ["TWITCH_CLIENT_ID", "TWITCH_CLIENT_SECRET"],

  // Yields pages of normalised records, ordered by IGDB id so that offsets stay stable.
  // `limit` caps the total number of games (for trial runs).
  async *fetchGames({
    env,
    minPopularity,
    limit = Infinity,
    fetchImpl = fetch,
    sleep = defaultSleep,
    now = Date.now,
  }) {
    const clientId = env.TWITCH_CLIENT_ID;
    const token = await getToken({ clientId, clientSecret: env.TWITCH_CLIENT_SECRET, fetchImpl });
    let lastRequest = 0;

    async function query(body) {
      for (let attempt = 1; ; attempt++) {
        const wait = lastRequest + MIN_REQUEST_GAP_MS - now();
        if (wait > 0) await sleep(wait);
        lastRequest = now();
        const response = await fetchImpl(API_URL, {
          method: "POST",
          headers: { "Client-ID": clientId, Authorization: `Bearer ${token}`, Accept: "application/json" },
          body,
        });
        if (response.ok) return response.json();
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === MAX_ATTEMPTS) {
          throw new Error(`IGDB request failed (${response.status}).`);
        }
        await sleep(1000 * attempt);
      }
    }

    let offset = 0;
    let remaining = limit;
    while (remaining > 0) {
      const size = Math.min(PAGE_SIZE, remaining);
      const page = await query(
        `fields ${FIELDS}; where total_rating_count >= ${minPopularity} & version_parent = null & game_type = (${GUESSABLE_TYPES.join(",")}); sort id asc; limit ${size}; offset ${offset};`,
      );
      if (page.length > 0) yield page.filter((game) => game.name).map(toRecord);
      if (page.length < size) return;
      offset += page.length;
      remaining -= page.length;
    }
  },
};
