// Snapshot of the Spotify library for chapter 03, music: the artists of every saved song counted, all
// time and per year, the five most played songs of the last four weeks, the newest save and the covers
// of the latest albums saved. Covers stay on Spotify: only their URL and album link are written, as
// Spotify's terms ask. No date finer than a month, no listening time.
// Run `bun run music` on a machine with a browser: it prints a sign-in link, waits on
// http://127.0.0.1:8888/callback (register that exact redirect URI on the app in the Spotify
// dashboard), then writes src/data/music.json. SPOTIFY_CLIENT_ID comes from the repo's root .env;
// the token lives in memory only.
import { createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID ?? "";
if (!CLIENT_ID) throw new Error("Set SPOTIFY_CLIENT_ID in the repo's root .env");
const PORT = 8888;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = "user-library-read user-top-read";
const OUT = new URL("../src/data/music.json", import.meta.url);
const API = "https://api.spotify.com/v1";

const base64url = (bytes: Buffer): string => bytes.toString("base64url");

/** Signs in through the browser (authorization code with PKCE) and returns an access token. */
async function signIn(): Promise<string> {
  const verifier = base64url(randomBytes(48));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  const state = base64url(randomBytes(16));
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    client_id: CLIENT_ID, response_type: "code", redirect_uri: REDIRECT, scope: SCOPES,
    state, code_challenge_method: "S256", code_challenge: challenge,
  }).toString();
  process.stdout.write(`Open this link and sign in to Spotify:\n${url}\n`);

  const code = await new Promise<string>((resolve, reject) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? "/", REDIRECT);
      if (url.pathname !== "/callback") { response.writeHead(404).end("Not found"); return; }
      const got = url.searchParams.get("code");
      const ok = url.searchParams.get("state") === state && got;
      response.writeHead(ok ? 200 : 400, { "Content-Type": "text/plain" }).end(ok ? "Signed in. You can close this tab." : "Sign-in refused");
      server.close();
      if (url.searchParams.get("state") !== state) reject(new Error("The sign-in came back with another state"));
      else if (!got) reject(new Error(`Spotify refused: ${url.searchParams.get("error") ?? "no code"}`));
      else resolve(got);
    });
    server.listen(PORT, "127.0.0.1");
  });

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, client_id: CLIENT_ID, code_verifier: verifier }),
  });
  if (!response.ok) throw new Error(`Token exchange failed: ${response.status}`);
  const { access_token: token }: { access_token: string } = await response.json();
  return token;
}

/** GET on the Web API, waiting out a rate limit as Retry-After says. */
async function get<T>(token: string, path: string): Promise<T> {
  for (;;) {
    const response = await fetch(path.startsWith("http") ? path : `${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (response.status === 429) {
      await sleep(Number(response.headers.get("Retry-After") ?? 2) * 1000);
      continue;
    }
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return (await response.json()) as T;
  }
}

interface Artist { name: string; external_urls: { spotify: string } }
interface Image { url: string; width: number | null }
interface Album { name: string; images: Image[]; external_urls: { spotify: string }; artists: Artist[] }
interface Track { name: string; duration_ms: number; artists: Artist[]; album: Album; external_urls: { spotify: string } }
interface Saved { added_at: string; track: Track | null }
interface Page<T> { items: T[]; next: string | null }

async function savedSongs(token: string): Promise<Saved[]> {
  const songs: Saved[] = [];
  for (let next: string | null = "/me/tracks?limit=50"; next; ) {
    const page: Page<Saved> = await get(token, next);
    songs.push(...page.items.filter((item) => item.track));
    next = page.next;
  }
  return songs;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const HEADLINERS = 40;
const PER_YEAR = 12;
const WALL = 24;
// artists left out of the snapshot altogether, named in SPOTIFY_HIDDEN (comma-separated, in the root
// .env, so the list stays out of the repo): their songs count nowhere, their covers show nowhere
const HIDDEN = new Set((process.env.SPOTIFY_HIDDEN ?? "").split(",").map((name) => name.trim().toLowerCase()).filter(Boolean));
const hidden = (track: Track): boolean =>
  [...track.artists, ...track.album.artists].some((artist) => HIDDEN.has(artist.name.toLowerCase()));

/** Artists by how many saved songs carry their name, most first, then by name. */
function ranked(tracks: Track[]): { name: string; songs: number; url: string }[] {
  const counts = new Map<string, { name: string; songs: number; url: string }>();
  for (const track of tracks) {
    for (const artist of track.artists) {
      const entry = counts.get(artist.name) ?? { name: artist.name, songs: 0, url: artist.external_urls.spotify };
      entry.songs += 1;
      counts.set(artist.name, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.songs - a.songs || a.name.localeCompare(b.name));
}

/** The cover closest to 300 px, as Spotify serves it: its URL is kept, never the image. */
function cover(album: Album) {
  const image = [...album.images].sort((a, b) => Math.abs((a.width ?? 0) - 300) - Math.abs((b.width ?? 0) - 300))[0];
  return { album: album.name, artist: album.artists.map((artist) => artist.name).join(", "), image: image?.url ?? "", url: album.external_urls.spotify };
}

function snapshot(saved: Saved[], top: Track[]) {
  const tracks = saved.flatMap((item) => (item.track ? [item.track] : []));
  const byYear = new Map<number, Saved[]>();
  for (const item of saved) {
    const year = Number(item.added_at.slice(0, 4));
    byYear.set(year, [...(byYear.get(year) ?? []), item]);
  }
  const years = [...byYear.entries()].sort(([a], [b]) => a - b).map(([year, items]) => {
    const yearTracks = items.flatMap((item) => (item.track ? [item.track] : []));
    return {
      year,
      songs: yearTracks.length,
      minutes: Math.round(yearTracks.reduce((sum, track) => sum + track.duration_ms, 0) / 60_000),
      artists: ranked(yearTracks).slice(0, PER_YEAR).map(({ name, songs }) => ({ name, songs })),
    };
  });
  const newestFirst = [...saved].sort((a, b) => b.added_at.localeCompare(a.added_at));
  const wall = new Map<string, ReturnType<typeof cover>>();
  for (const item of newestFirst) {
    if (!item.track || wall.size >= WALL) continue;
    const album = cover(item.track.album);
    if (album.image && !wall.has(album.url)) wall.set(album.url, album);
  }
  const first = newestFirst.at(-1)?.added_at ?? "";
  const song = (track: Track) => ({
    title: track.name, artist: track.artists.map((artist) => artist.name).join(", "), url: track.external_urls.spotify, cover: cover(track.album),
  });
  return {
    taken: new Date().toISOString().slice(0, 10),
    since: first ? `${MONTHS[Number(first.slice(5, 7)) - 1]} ${first.slice(0, 4)}` : "",
    songs: tracks.length,
    minutes: Math.round(tracks.reduce((sum, track) => sum + track.duration_ms, 0) / 60_000),
    headliners: ranked(tracks).slice(0, HEADLINERS),
    years,
    month: top.slice(0, 5).map(song),
    last: newestFirst[0]?.track ? song(newestFirst[0].track) : null,
    wall: [...wall.values()],
  };
}

const token = await signIn();
const [saved, top] = await Promise.all([
  savedSongs(token),
  get<Page<Track>>(token, "/me/top/tracks?time_range=short_term&limit=10").then((page) => page.items),
]);
const out = snapshot(saved.filter((item) => item.track && !hidden(item.track)), top.filter((track) => !hidden(track)));
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
process.stdout.write(`${out.songs} saved songs over ${out.years.length} years written to src/data/music.json\n`);
