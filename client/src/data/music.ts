// Chapter 03's snapshot of the Spotify library, taken by `bun run music` (tools/spotify.ts) like the
// GitHub and GitLab activity. Covers stay on Spotify's servers: the snapshot keeps their URL and the
// album's link, which the page shows with each one, as Spotify's terms ask.
//   headliners, years <- GET /me/tracks, every saved song: its artists and the year it was saved
//   month             <- GET /me/top/tracks?time_range=short_term, the first five
//   wall              <- the albums of the newest saves, one cover each
import snapshot from "./music.json";

export interface Billed { name: string; songs: number }
export interface Headliner extends Billed { url: string }
export interface Day { year: number; songs: number; minutes: number; artists: Billed[] }
export interface Cover { album: string; artist: string; image: string; url: string }
export interface Song { title: string; artist: string; url: string; cover: Cover }

export const TAKEN: string = snapshot.taken;
export const SINCE: string = snapshot.since;
export const SONGS: number = snapshot.songs;
export const MINUTES: number = snapshot.minutes;
export const HEADLINERS: Headliner[] = snapshot.headliners;
export const DAYS: Day[] = snapshot.years;
export const MONTH: Song[] = snapshot.month;
export const WALL: Cover[] = snapshot.wall;

// the artists from Caen, who get their own stage
export const NORMANDY = ["Orelsan", "Gringe", "Casseurs Flowters"];
