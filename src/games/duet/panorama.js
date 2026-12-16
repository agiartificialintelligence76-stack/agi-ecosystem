// The first stop is part of the initial load. Later stations can decode in
// the background. A failed request leaves the procedural skyline playable.
export function panoramas(folder, names) {
  const images = [];
  const pending = names.map(async (name, index) => {
    const image = new Image();
    if (index) image.fetchPriority = 'low';
    image.src = '/images/' + folder + '/' + name + '.webp';
    try {
      await image.decode();
      images[index] = image;
    } catch {
      images[index] = null;
    }
  });
  return { images, ready: pending[0] };
}
