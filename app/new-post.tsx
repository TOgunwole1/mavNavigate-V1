import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MyAvatar } from '@/components/avatar';
import { MembersOnly } from '@/components/members-only';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { NightColors } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { useMyAccount } from '@/lib/account';
import { loadFeed, socialFailure } from '@/lib/board';
import { addPhotos, changeDraft, publish, removePhoto, useNewPost } from '@/lib/new-post';
import { choosePhotos, preparePhotos } from '@/lib/photos';
import type { Post } from '@/lib/social';

const android = Platform.OS === 'android';
const MOST = Settings.social.postMost;

const AUDIENCES: { visibleTo: Post['visibleTo']; label: string; icon: IconName }[] = [
  { visibleTo: 'students', label: 'All students', icon: 'public' },
  { visibleTo: 'connections', label: 'Connections', icon: 'social' },
];

export default function NewPostScreen() {
  return (
    <MembersOnly title="Social" icon="social" heading="Meet other UTA students">
      <NewPost />
    </MembersOnly>
  );
}

function NewPost() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const alias = useMyAccount()?.alias ?? '';
  const { draft, refused } = useNewPost();
  const [adding, setAdding] = useState(false);
  const { busy, error, submit, clearError } = useSubmit(socialFailure);

  const post = async () => {
    if (!(await submit(publish))) return;
    void loadFeed('everyone');
    void loadFeed('connections');
    router.back();
  };

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={android ? undefined : 'padding'} style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <View style={!android && styles.raised}>
          {/* The draft stays for next time. */}
          <RoundButton icon="close" label="Close" plain={android} onPress={() => router.back()} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          New post
        </Text>
        <Button
          small
          label={busy ? 'Posting…' : 'Post'}
          disabled={busy || adding || draft.body.trim() === ''}
          onPress={() => void post()}
        />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {error && (
          <View accessibilityRole="alert" style={styles.failed}>
            <Icon name="closedPath" size={24} color="dangerText" filled />
            <View style={styles.grow}>
              <Text style={styles.failedTitle}>{refused ? `Photo ${refused} can’t be posted` : 'Your post wasn’t sent'}</Text>
              <Text style={styles.failedText}>
                {refused ? 'Remove it or choose another.' : error} Everything is saved here.
              </Text>
            </View>
          </View>
        )}
        <View style={styles.author}>
          <MyAvatar alias={alias} size={36} />
          <Text style={styles.alias}>{alias}</Text>
        </View>
        <TextInput
          accessibilityLabel="Your post"
          autoFocus={draft.body === ''}
          defaultValue={draft.body}
          editable={!busy}
          keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
          maxLength={MOST}
          multiline
          placeholder="The first line is your headline"
          placeholderTextColor={colors.textSecondary}
          scrollEnabled={false}
          style={styles.input}
          onChangeText={(body) => changeDraft({ body })}
        />
        <Text style={styles.count}>
          {draft.body.length.toLocaleString('en-US')} of {MOST.toLocaleString('en-US')} characters
        </Text>

        <Photos refused={refused} busy={busy} adding={adding} onAdding={setAdding} onRemoved={clearError} />

        <Text accessibilityRole="header" style={styles.heading}>
          Location
        </Text>
        <View style={styles.place}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={draft.buildingName ? `${draft.buildingName}, selected` : 'Add a location'}
            disabled={busy}
            onPress={() => router.navigate('/post-place')}
            style={styles.placeName}>
            <Icon name="place" size={24} color="accent" filled />
            <View style={styles.grow}>
              <Text style={styles.placeTitle}>{draft.buildingName ?? 'Add a location'}</Text>
              {draft.buildingName && <Text style={styles.placeText}>Readers can get directions</Text>}
            </View>
          </Pressable>
          {draft.buildingName ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove location"
              disabled={busy}
              onPress={() => changeDraft({ buildingName: null })}
              style={styles.remove}>
              <Icon name="close" size={20} color="textSecondary" />
            </Pressable>
          ) : (
            <View style={styles.remove}>
              <Icon name="open" size={android ? 20 : 15} color="textSecondary" />
            </View>
          )}
        </View>

        <Text accessibilityRole="header" style={styles.heading}>
          Who can see it?
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Who can see it?" style={styles.audiences}>
          {AUDIENCES.map(({ visibleTo, label, icon }) => {
            const chosen = visibleTo === draft.visibleTo;
            return (
              <Pressable
                key={visibleTo}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                disabled={busy}
                onPress={() => changeDraft({ visibleTo })}
                style={[styles.audience, chosen && styles.chosen]}>
                <Icon name={icon} size={20} color={chosen ? 'white' : 'textSecondary'} />
                <Text style={[styles.audienceText, chosen && styles.chosenText]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type PhotosProps = {
  refused: number | null;
  busy: boolean;
  adding: boolean;
  onAdding: (adding: boolean) => void;
  onRemoved: () => void;
};

function Photos({ refused, busy, adding, onAdding, onRemoved }: PhotosProps) {
  const colors = useColors();
  const styles = useStyles();
  const { photos } = useNewPost().draft;
  const [failed, setFailed] = useState(0);
  const left = Settings.photos.most - photos.length;

  const add = async () => {
    setFailed(0);
    onAdding(true);
    try {
      const prepared = await preparePhotos(await choosePhotos(left));
      addPhotos(prepared.photos);
      setFailed(prepared.failed);
    } catch {
      setFailed(1);
    } finally {
      onAdding(false);
    }
  };

  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Photos
      </Text>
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
              onPress={() => {
                removePhoto(id);
                onRemoved();
              }}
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
            style={[styles.photo, styles.addPhoto]}>
            {adding ? <ActivityIndicator color={colors.accent} /> : <Icon name="photo" size={26} color="heading" />}
            <Text style={styles.addText}>Add</Text>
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
  screen: { flex: 1, backgroundColor: colors.page },
  top: {
    paddingHorizontal: android ? 8 : 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  title: { flex: 1, fontSize: android ? 22 : 19, fontWeight: android ? '600' : '700', color: colors.text },
  content: { paddingTop: 8, paddingHorizontal: 20 },
  grow: { flex: 1 },
  failed: {
    marginBottom: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.dangerSoft,
  },
  failedTitle: { fontSize: 16, fontWeight: '700', color: colors.dangerText },
  failedText: { fontSize: 15, lineHeight: 21, color: colors.dangerText },
  author: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  alias: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 130,
    paddingTop: 14,
    paddingBottom: 10,
    fontSize: 19,
    lineHeight: 26,
    textAlignVertical: 'top',
    color: colors.text,
  },
  count: { fontSize: 14, color: colors.textSecondary },
  heading: { marginTop: 24, marginBottom: 10, fontSize: 16, fontWeight: '700', color: colors.text },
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
  addText: { fontSize: 14, fontWeight: '600', color: colors.heading },
  photoFailed: { marginTop: 10, fontSize: 15, color: colors.errorText },
  place: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, backgroundColor: colors.fill },
  placeName: {
    flex: 1,
    minHeight: 64,
    paddingLeft: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  placeTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  placeText: { fontSize: 14, color: colors.textSecondary },
  remove: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  audiences: { padding: 4, flexDirection: 'row', gap: 4, borderRadius: 28, backgroundColor: colors.fill },
  audience: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 24,
  },
  chosen: { backgroundColor: colors.blue },
  audienceText: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  chosenText: { color: colors.white },
}));
