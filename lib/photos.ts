import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Platform } from 'react-native';

import { Settings } from '@/constants/settings';
import { cutOut, type Fit, type Size } from '@/lib/photo-fit';
import { AVATAR, AVATAR_THUMB, bytesOf, fit, FULL, shrink, THUMB, type Saved, type Step } from '@/lib/shrink';

/** Ready to send: turned the right way up, small enough, and without the location or camera data. */
export type Photo = { id: string; uri: string; full: Uint8Array; thumb: Uint8Array };

const { fullMost, thumbMost } = Settings.photos;
let made = 0;

const saver = (image: ImageRef) => async ({ side, quality }: Step): Promise<Saved> => {
  const context = ImageManipulator.manipulate(image).resize(fit(image.width, image.height, side));
  const small = await context.renderAsync();
  try {
    const { uri, base64 } = await small.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
    if (!base64) throw new Error('photo_not_saved');
    return { uri, bytes: bytesOf(base64) };
  } finally {
    small.release();
    context.release();
  }
};

async function prepare(uri: string): Promise<Photo | null> {
  const context = ImageManipulator.manipulate(uri);
  // Drawn once at full size. A phone's photo takes a lot of memory, so it's let go at once after.
  const image = await context.renderAsync();
  try {
    const full = await shrink(FULL, fullMost, saver(image));
    const thumb = await shrink(THUMB, thumbMost, saver(image));
    return full && thumb && { id: `${++made}`, uri: full.uri, full: full.bytes, thumb: thumb.bytes };
  } finally {
    image.release();
    context.release();
  }
}

/** A photo to be fitted in the profile circle: turned the right way up, and small enough to move around. */
export type OpenPhoto = Size & { uri: string };

export async function openPhoto(uri: string): Promise<OpenPhoto> {
  const context = ImageManipulator.manipulate(uri);
  const image = await context.renderAsync();
  try {
    const size = fit(image.width, image.height, FULL[0].side);
    const { uri: saved } = await saver(image)({ side: FULL[0].side, quality: 0.9 });
    return { ...size, uri: saved };
  } finally {
    image.release();
    context.release();
  }
}

/** Cuts out the square around the circle and makes it ready to send. */
export async function cutPhoto(photo: OpenPhoto, chosen: Fit, circle: number): Promise<Photo> {
  const context = ImageManipulator.manipulate(photo.uri).crop(cutOut(chosen, photo, circle));
  const image = await context.renderAsync();
  try {
    const full = await shrink(AVATAR, Settings.profilePhoto.fullMost, saver(image));
    const thumb = await shrink(AVATAR_THUMB, Settings.profilePhoto.thumbMost, saver(image));
    if (!full || !thumb) throw new Error('photo_too_large');
    return { id: `${++made}`, uri: full.uri, full: full.bytes, thumb: thumb.bytes };
  } finally {
    image.release();
    context.release();
  }
}

/** Opens the phone's own picker, which needs no permission: the app gets only the photos chosen in it. */
export async function choosePhotos(most: number): Promise<string[]> {
  const { assets } = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    orderedSelection: true,
    selectionLimit: most,
    quality: 1,
    exif: false,
  });
  // Some Android pickers ignore the limit.
  return (assets ?? []).slice(0, most).map(({ uri }) => uri);
}

/** One at a time, so several big photos aren't in memory together. `failed` counts the unreadable ones. */
export async function preparePhotos(uris: string[]) {
  const photos: Photo[] = [];
  for (const uri of uris) {
    const photo = await prepare(uri).catch(() => null);
    if (photo) photos.push(photo);
  }
  return { photos, failed: uris.length - photos.length };
}

/**
 * On a phone, Expo's `fetch` refuses the usual `{ uri }` part, and React Native can't make a Blob from
 * bytes. It takes a part that hands over its own bytes.
 */
const filePart = (name: string, bytes: Uint8Array) =>
  (Platform.OS === 'web'
    ? new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' })
    : { name, type: 'image/jpeg', bytes: async () => bytes }) as Blob;

export function profilePhotoForm({ full, thumb }: Photo) {
  const form = new FormData();
  form.append('photo', filePart('photo.jpg', full));
  form.append('thumbnail', filePart('thumbnail.jpg', thumb));
  return form;
}

/** The service pairs photos and thumbnails by their order. */
export function addToForm(form: FormData, photos: Photo[]) {
  photos.forEach(({ full, thumb }, index) => {
    form.append('photos', filePart(`${index + 1}.jpg`, full));
    form.append('thumbnails', filePart(`${index + 1}.jpg`, thumb));
  });
}
