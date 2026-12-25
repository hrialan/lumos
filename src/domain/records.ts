export interface Album {
  id: string;
  name: string;
  created: number;
  expires?: number;
}

export interface Photo<Thumbnail = ArrayBuffer> {
  id: string;
  name: string;
  title: string;
  place: string;
  note: string;
  created: number;
  expires: number;
  thumb: Thumbnail;
  album: Album | null;
}
