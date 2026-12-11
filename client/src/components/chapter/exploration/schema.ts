// The photos of chapter 02 in the page's structured data: who took them and how to ask to reuse one.
import { photoGallery, type Node } from "../../../lib/schema";
import { ROLL, rights } from "../../../lib/photo-meta";

export const schema = (site: URL, path: string): Node[] => [
  photoGallery(site, path, ROLL.map((photo) => ({ id: photo.id, title: photo.title, place: photo.place, taken: photo.taken, rights: rights(photo) }))),
];
