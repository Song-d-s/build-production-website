export const base = '/build-production-website/showcases/objects/'
export const kinds = ['Lighting', 'Seating', 'Vessels'] as const
type Piece = {
  slug: string
  title: string
  kind: (typeof kinds)[number]
  material: string
  size: string
  alt: string
  note: string
}
export const pieces: Piece[] = [
  {
    slug: 'dome',
    title: 'Dome 01',
    kind: 'Lighting',
    material: 'Lacquered aluminium',
    size: '38 × 38 × 42 cm',
    alt: 'Vermilion table lamp with a domed shade',
    note: 'A single coat of red ties the wide shade to a short cylindrical stem. The recessed bulb keeps the brightest light below eye level, close to the page.',
  },
  {
    slug: 'fold',
    title: 'Fold Chair',
    kind: 'Seating',
    material: 'Bent oak plywood',
    size: '46 × 49 × 75 cm',
    alt: 'Blond oak dining chair with a curved back',
    note: 'A sheet of oak sweeps up from the seat. The cutout below the backrest lets light through the curve and gives your hand somewhere to lift.',
  },
  {
    slug: 'orbit',
    title: 'Orbit Vase',
    kind: 'Vessels',
    material: 'Glazed stoneware',
    size: '28 × 11 × 35 cm',
    alt: 'Deep blue ceramic vase with a round central opening',
    note: 'The cobalt glaze gathers along the inside of the ring. Add a single stem and its line picks up where the narrow neck stops.',
  },
  {
    slug: 'moss',
    title: 'Moss Lounge',
    kind: 'Seating',
    material: 'Wool bouclé',
    size: '89 × 82 × 71 cm',
    alt: 'Olive green armchair with a low wraparound back',
    note: 'An uninterrupted band of textured wool curves around the sitter. Feet tucked well inside the perimeter give a heavy chair a sliver of air.',
  },
  {
    slug: 'halo',
    title: 'Halo Lamp',
    kind: 'Lighting',
    material: 'Washi and steel',
    size: '31 × 31 × 39 cm',
    alt: 'Ivory paper lantern on three dark wire legs',
    note: 'Horizontal ribs stretch a translucent paper skin over a delicate frame. The wire feet raise the paper just enough to cast a soft pool of light underneath.',
  },
  {
    slug: 'flute',
    title: 'Flute Bowl',
    kind: 'Vessels',
    material: 'Polished steel',
    size: '32 × 32 × 21 cm',
    alt: 'Fluted silver bowl on a round pedestal',
    note: 'A fluted wall breaks reflections into narrow strips. Below it, a plain cylindrical foot brings the whole room back into focus.',
  },
]
if (
  new Set(pieces.map((p) => p.slug)).size !== pieces.length ||
  pieces.some((p) => !p.note || !/^[a-z]+$/.test(p.slug))
)
  throw Error('Check catalog entries')
