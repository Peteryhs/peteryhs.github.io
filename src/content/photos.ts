export interface Photo {
  id: string
  title: string
  src: string
}

// The Photos folder shows the first three. The Sony in the gear dock prints
// every photo here in turn, with its title on the Polaroid.
export const photos: Photo[] = [
  { id: 'p1', title: 'The Bund Waterfront', src: `${import.meta.env.BASE_URL}photos-bund.webp` },
  { id: 'p2', title: 'Forbidden City Overlook', src: `${import.meta.env.BASE_URL}photos-palace.webp` },
  { id: 'p3', title: 'Urban Dawn & Mountains', src: `${import.meta.env.BASE_URL}photos-cityscape.webp` },
]
