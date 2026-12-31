import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { choosePhotos, preparePhotos, type Photo } from '@/lib/photos';

type Props = {
  photos: Photo[];
  /** The photo the service refused, counted from 1. */
  refused: number | null;
  /** While the whole thing is being sent. */
  busy: boolean;
  /** While chosen photos are made ready. */
  adding: boolean;
  onAdding: (adding: boolean) => void;
  onAdd: (photos: Photo[]) => void;
  onRemove: (id: string) => void;
  /** One wide button until there is a photo, for when one is needed. */
  wide?: boolean;
};

/** The photos of a post or a listing: choosing them, and taking them off again. */
export function PhotoPicker({ photos, refused, busy, adding, onAdding, onAdd, onRemove, wide = false }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [failed, setFailed] = useState(0);
  const left = Settings.photos.most - photos.length;
  const alone = wide && photos.length === 0;

  const add = async () => {
    setFailed(0);
    onAdding(true);
    try {
      const prepared = await preparePhotos(await choosePhotos(left));
      onAdd(prepared.photos);
      setFailed(prepared.failed);
    } catch {
      setFailed(1);
    } finally {
      onAdding(false);
    }
  };

  return (
    <>
      <View style={styles.photos}>
        {photos.map(({ id, uri }, index) => (
          <View key={id} style={[styles.photo, refused === index + 1 && styles.refused]}>
            <Image
              source={{ uri }}
              accessible
              accessibilityLabel={`Photo ${index + 1}`}
              cachePolicy="memory"
              contentFit="cover"
              style={styles.picture}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove photo ${index + 1}`}
              disabled={busy}
              onPress={() => onRemove(id)}
              style={styles.removePhoto}>
              <View style={styles.cross}>
                <Icon name="close" size={14} color="white" />
              </View>
            </Pressable>
          </View>
        ))}
        {left > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add photo, up to ${Settings.photos.most}`}
            accessibilityState={{ busy: adding, disabled: busy || adding }}
            disabled={busy || adding}
            onPress={() => void add()}
            android_ripple={{ color: colors.soft }}
            style={[styles.photo, styles.addPhoto, wide && styles.onScreen, alone && styles.alone]}>
            {adding ? <ActivityIndicator color={colors.accent} /> : <Icon name="photo" size={26} color="heading" />}
            <Text style={styles.addText}>{alone ? 'Add photos' : 'Add'}</Text>
          </Pressable>
        )}
      </View>
      {failed > 0 && (
        <Text accessibilityRole="alert" style={styles.photoFailed}>
          {failed === 1 ? 'A photo couldn’t be added.' : `${failed} photos couldn’t be added.`} Choose another.
        </Text>
      )}
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 78, height: 78, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.fill },
  refused: { borderWidth: 3, borderColor: colors.danger },
  picture: { flex: 1 },
  removePhoto: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 44,
    height: 44,
    paddingTop: 5,
    paddingRight: 5,
    alignItems: 'flex-end',
  },
  cross: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 31, 51, 0.72)',
  },
  addPhoto: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  // A listing's page is already the color of `fill`.
  onScreen: { backgroundColor: colors.tint },
  alone: { width: '100%', height: 100, borderRadius: 22, gap: 8 },
  addText: { fontSize: 14, fontWeight: '600', color: colors.heading },
  photoFailed: { marginTop: 10, fontSize: 15, color: colors.errorText },
}));
