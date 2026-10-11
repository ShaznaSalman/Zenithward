import data from '@data/image-credits.json';

export interface ImageCredit {
  title: string;
  credit: string;
  license: string;
  source: string;
}

const images = data.images as Record<string, ImageCredit>;

/** Look up the credit for an image path like "/images/space/moon.jpg". */
export function getCredit(path: string | undefined): ImageCredit | undefined {
  return path ? images[path] : undefined;
}

export function allCredits(): [string, ImageCredit][] {
  return Object.entries(images);
}
