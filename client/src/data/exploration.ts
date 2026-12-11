// The exploration roll: one entry per photo, oldest first. `file` is the original in client/photos/
// (kept out of the repo: it holds the exact GPS position). `bun run photos` reads each original's
// EXIF, makes the published copies in public/photos/ with the copyright in their metadata, and
// writes what the page shows to exploration.json. `exif` fills in what an original does not carry,
// and wins over what it carries badly (a phone's model code for its name).

export interface ShotExif {
  /** YYYY-MM-DDTHH:MM, local time where the photo was taken, or YYYY-MM-DD when the hour is lost */
  taken: string;
  lat: number;
  lon: number;
  // what a copy that went through a messaging app or an editor no longer says stays unknown: the
  // page writes "not recorded" rather than a guess
  camera?: string;
  lens?: string;
  /** mm */
  focal?: number;
  aperture?: number;
  /** seconds, as a fraction: "1/500" */
  shutter?: string;
  iso?: number;
}

/** What tools/photos.ts writes to exploration.json for each photo, and what the page reads. */
export interface PublishedShot extends ShotExif {
  id: string;
  title: string;
  place: string;
  note?: string;
  sample: boolean;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

export interface Shot {
  /** URL-safe, unique: the published files are /photos/<id>.jpg and /photos/<id>-s.jpg */
  id: string;
  file: string;
  title: string;
  place: string;
  note?: string;
  /** A stand-in drawn for the layout, not a photograph */
  sample?: boolean;
  exif?: Partial<ShotExif>;
}

// a phone: its EXIF names the model and not the lens, nor the focal length as a 24x36 would read it
const PHONE = { camera: "Samsung Galaxy S10 Lite", lens: "main camera, 26 mm equivalent" };

export const SHOTS: Shot[] = [
  {
    id: "val-de-saane-bridge", file: "IMG_20210830_174240_748.jpg",
    title: "The bike on the little bridge", place: "Val-de-Saâne, Seine-Maritime",
    // an edited square copy, its EXIF lost: the day and hour are the file name's, the place the village's
    exif: { taken: "2021-08-30T17:42", lat: 49.71, lon: 0.97 },
  },
  {
    id: "dieppe-beach", file: "20220602_204404.jpg",
    title: "Sunset over the pebbles", place: "Dieppe, Seine-Maritime",
    exif: PHONE,
  },
  {
    id: "saint-wandrille-wall", file: "20220723_192224.jpg",
    title: "The road along the wall", place: "Saint-Wandrille-Rançon, Seine-Maritime",
    exif: PHONE,
  },
  {
    id: "dieppe-bon-secours", file: "20221001_185338_1.jpg",
    title: "The cross above the harbour", place: "Dieppe, Seine-Maritime",
    // the chapel Notre-Dame-de-Bon-Secours, on the Pollet cliff; the copy kept no EXIF
    exif: { camera: PHONE.camera, taken: "2022-10-01T18:53", lat: 49.93, lon: 1.09 },
  },
  {
    id: "rouen-cross", file: "20221112_154558.jpg",
    title: "A cross in the leaves", place: "Rouen, Seine-Maritime",
    exif: PHONE,
  },
  {
    id: "elbeuf-streetlight", file: "IMG-20230518-WA0003.jpg",
    title: "A streetlight against the blue hour", place: "Elbeuf, Seine-Maritime",
    // back from a messaging app, which kept neither the camera nor the hour: the day is the file's
    exif: { taken: "2023-05-18", lat: 49.28, lon: 1.0 },
  },
  {
    id: "elbeuf-railway", file: "20230524_134737.jpg",
    title: "A line gone back to green", place: "Elbeuf, Seine-Maritime",
    exif: PHONE,
  },
  {
    id: "etretat-needle", file: "20230720_153617.jpg",
    title: "The Needle and the Aval arch", place: "Étretat, Seine-Maritime",
    exif: PHONE,
  },
  {
    id: "ouistreham-wheel", file: "20230816_005147.jpg",
    title: "The big wheel on the beach, at night", place: "Ouistreham, Calvados",
    // a cropped copy, its EXIF lost
    exif: { camera: PHONE.camera, taken: "2023-08-16T00:51", lat: 49.29, lon: -0.25 },
  },
  {
    id: "paris-tower-roofs", file: "IMG_0384.HEIC",
    title: "The tower over the roofs", place: "Paris",
    exif: { taken: "2025-10-28T18:22", lat: 48.88, lon: 2.32 },
  },
  {
    id: "noisy-snow", file: "IMG_0627.HEIC",
    title: "A trolley left in the snow", place: "Noisy-le-Grand, Seine-Saint-Denis",
    exif: { taken: "2026-01-07T09:38", lat: 48.84, lon: 2.55 },
  },
  {
    id: "rosny-cedar", file: "IMG_1123.HEIC",
    title: "A cedar over the parked cars", place: "Rosny-sous-Bois, Seine-Saint-Denis",
    exif: { taken: "2026-05-01T19:12", lat: 48.86, lon: 2.48 },
  },
  {
    id: "saint-jean-de-monts-tide", file: "IMG_1389.HEIC",
    title: "Two walkers on the wet sand", place: "Saint-Jean-de-Monts, Vendée",
    exif: { taken: "2026-07-13T22:48", lat: 46.8, lon: -2.12 },
  },
  {
    id: "saint-jean-de-monts-window", file: "IMG_1438.HEIC",
    title: "Saint Benedict under the window", place: "Saint-Jean-de-Monts, Vendée",
    exif: { taken: "2026-07-16T15:14", lat: 46.79, lon: -2.06 },
  },
];
