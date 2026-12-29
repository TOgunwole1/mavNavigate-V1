import { requireOptionalNativeModule } from 'expo';

import type { ReadText } from '@/lib/schedule';

type TextReader = {
  /**
   * Reads the printed words of a picture or a PDF, on the phone, and where each one is. Then deletes the
   * file if it's a copy in the app's cache, as the pickers make. Fails with `file_locked` for a PDF that
   * needs a password, and `file_unreadable` for anything else.
   */
  read(uri: string, pagesMost: number, pixelsMost: number, pdfScale: number): Promise<ReadText[]>;
};

/** Null in a browser and in Expo Go, which can't hold native code of our own. */
export default requireOptionalNativeModule<TextReader>('TextReader');
