import details from '@/data/building-departments.json';
import { Settings } from '@/constants/settings';
import { BUILDINGS } from '@/lib/buildings';
import { createClassFinder, type FoundClass } from '@/lib/schedule';
import TextReader from '@/modules/text-reader';

const findClasses = createClassFinder(BUILDINGS, details.buildings);

/** False in a browser and in Expo Go, where the student can only type their classes. */
export const canReadSchedule = TextReader !== null;

/**
 * Finds the classes in a screenshot or a PDF that a picker returned, on the phone. The picker's copy is
 * deleted, and the words read are kept nowhere. Never log them. An empty list means no classes were found.
 * Fails with the code `file_locked` or `file_unreadable`.
 */
export async function readSchedule(uri: string): Promise<FoundClass[]> {
  if (!TextReader) throw new Error('reader_missing');
  const { pagesMost, pixelsMost, pdfScale } = Settings.schedule;
  return findClasses(await TextReader.read(uri, pagesMost, pixelsMost, pdfScale));
}
