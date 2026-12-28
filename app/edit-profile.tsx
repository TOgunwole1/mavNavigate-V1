import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { MembersOnly } from '@/components/members-only';
import { Rows } from '@/components/pulse/sheet';
import { AliasField, useAlias } from '@/components/sign-in/alias-field';
import { FitPhoto } from '@/components/social/fit-photo';
import { ListState } from '@/components/social/list-state';
import { PhotoMenu } from '@/components/social/photo-menu';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { TextField } from '@/components/ui/text-field';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { saveAlias, useMyAccount } from '@/lib/account';
import { ApiError } from '@/lib/api';
import { socialFailure } from '@/lib/board';
import { loadMyProfile, saveMyPhoto, saveMyProfile, useMyProfile } from '@/lib/my-profile';
import type { Fit } from '@/lib/photo-fit';
import { choosePhotos, cutPhoto, openPhoto, type OpenPhoto, type Photo } from '@/lib/photos';
import type { MyProfile } from '@/lib/social';

const MOST = Settings.social.aboutMost;

const AUDIENCES: { visibleTo: MyProfile['visibleTo']; label: string; icon: IconName }[] = [
  { visibleTo: 'students', label: 'All students', icon: 'public' },
  { visibleTo: 'connections', label: 'My connections only', icon: 'social' },
];

const photoFailed = 'That photo couldn’t be opened. Choose another.';

/** The service's own words for these are about a post. */
const failure = (error: unknown) =>
  error instanceof ApiError && error.code === 'photo_refused'
    ? 'That photo can’t be used. Choose another.'
    : error instanceof ApiError && error.code === 'photo_storage_full'
      ? 'Photos can’t be added right now. Try again later.'
      : socialFailure(error);

export default function EditProfileScreen() {
  return (
    <MembersOnly title="Social" icon="social" heading="Meet other UTA students">
      <EditProfile />
    </MembersOnly>
  );
}

function EditProfile() {
  const router = useRouter();
  const mine = useMyProfile();
  const waiting = mine.status === 'loading';
  useEffect(() => {
    if (waiting) void loadMyProfile();
  }, [waiting]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/my-profile'));
  // Saving replaces everything, so there is no form until what's saved now is known.
  if (mine.status !== 'ready')
    return (
      <FormPage title="Edit profile" leave="close" onLeave={close}>
        <ListState status={mine.status} onRetry={() => void loadMyProfile()} />
      </FormPage>
    );
  return <Form profile={mine.profile} onClose={close} />;
}

function Form({ profile, onClose }: { profile: MyProfile; onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const saved = useMyAccount()?.alias ?? null;
  const field = useAlias(saved);
  const [about, setAbout] = useState(profile.about ?? '');
  const [visibleTo, setVisibleTo] = useState(profile.visibleTo);
  const [aliasError, setAliasError] = useState<string | null>(null);
  const { busy, error, submit, clearError } = useSubmit(failure);
  /** What Save does to the photo: a new one, null to remove it, or nothing. */
  const [change, setChange] = useState<Photo | null>();
  const [menu, setMenu] = useState(false);
  const [opened, setOpened] = useState<OpenPhoto | null>(null);
  /** The photo is being opened, or cut. */
  const [working, setWorking] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const hasPhoto = change === undefined ? Boolean(profile.photo) : change !== null;

  const work = async (task: () => Promise<void>) => {
    setPhotoError(null);
    setWorking(true);
    await task().catch(() => setPhotoError(photoFailed));
    setWorking(false);
  };
  const choose = () =>
    work(async () => {
      setMenu(false);
      const [uri] = await choosePhotos(1);
      if (uri) setOpened(await openPhoto(uri));
    });
  const use = (photo: OpenPhoto, fit: Fit, circle: number) =>
    work(async () => {
      setChange(await cutPhoto(photo, fit, circle));
      setOpened(null);
    });
  const pressPhoto = () => {
    Keyboard.dismiss();
    clearError();
    if (hasPhoto) setMenu(true);
    else void choose();
  };
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeFitting = useCallback(() => {
    setPhotoError(null);
    setOpened(null);
  }, []);

  const save = async () => {
    setAliasError(null);
    const worked = await submit(async () => {
      // First, since it can be taken: then nothing else is saved either.
      if (field.changed)
        await saveAlias(field.alias).catch((failure) => {
          if (failure instanceof ApiError && failure.code.startsWith('alias_')) setAliasError(failure.message);
          throw failure;
        });
      if (change !== undefined) {
        await saveMyPhoto(change);
        // Not again, if the rest fails and Save is pressed once more.
        setChange(undefined);
      }
      await saveMyProfile(about, visibleTo);
    });
    if (worked) onClose();
  };

  const covered = menu || opened !== null;
  return (
    <View style={styles.whole}>
      <View
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        style={styles.whole}>
        <FormPage
          title="Edit profile"
          leave="close"
          onLeave={onClose}
          error={aliasError ? null : (photoError ?? error)}
          footer={<Button label="Save" disabled={busy || working || (field.changed && !field.canSave)} onPress={() => void save()} />}>
          {profile.photo === undefined ? (
            // This Social service doesn't have profile photos yet.
            <View style={styles.avatar}>
              <Avatar alias={field.alias} size={88} studentId={profile.studentId} />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hasPhoto ? 'Change photo' : 'Add a photo'}
              accessibilityState={{ busy: working, disabled: busy || working }}
              disabled={busy || working}
              onPress={pressPhoto}
              style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
              <View>
                <Avatar
                  alias={field.alias}
                  size={88}
                  studentId={profile.studentId}
                  photo={change === null ? null : profile.photo}
                  chosen={change?.uri}
                />
                <View style={styles.pen}>
                  {working ? <ActivityIndicator size="small" color={colors.white} /> : <Icon name="edit" size={17} color="white" />}
                </View>
              </View>
              <Text style={styles.photoText}>{hasPhoto ? 'Change photo' : 'Add a photo'}</Text>
            </Pressable>
          )}
          <AliasField
            field={field}
            saved={saved}
            hint="3 to 30 letters, numbers and hyphens. Don’t use your real name."
            error={aliasError}
            onEdit={() => {
              setAliasError(null);
              clearError();
            }}
          />
          <TextField
            label="About you"
            hint={about ? `Optional · ${about.length} of ${MOST} characters` : 'Optional'}
            defaultValue={about}
            maxLength={MOST}
            multiline
            placeholder="A line or two, if you want"
            scrollEnabled={false}
            onChangeText={setAbout}
          />
          <View accessibilityRole="radiogroup" accessibilityLabel="Who can see your details?">
            <Text style={styles.label}>Who can see your details?</Text>
            <Rows>
              {AUDIENCES.map(({ visibleTo: audience, label, icon }, index) => {
                const chosen = audience === visibleTo;
                return (
                  <Pressable
                    key={audience}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: chosen }}
                    disabled={busy}
                    android_ripple={{ color: colors.soft }}
                    onPress={() => setVisibleTo(audience)}
                    style={({ pressed }) => [
                      styles.audience,
                      index > 0 && styles.divided,
                      pressed && Platform.OS !== 'android' && styles.pressed,
                    ]}>
                    <View style={styles.circle}>
                      <Icon name={icon} size={22} color="heading" />
                    </View>
                    <Text style={styles.name}>{label}</Text>
                    {chosen ? <Icon name="clear" size={26} color="accent" filled /> : <View style={styles.open} />}
                  </Pressable>
                );
              })}
            </Rows>
          </View>
        </FormPage>
      </View>
      {menu && (
        <PhotoMenu
          onChoose={() => void choose()}
          onRemove={() => {
            setMenu(false);
            setPhotoError(null);
            // One that was never sent is just dropped.
            setChange(profile.photo ? null : undefined);
          }}
          onClose={closeMenu}
        />
      )}
      {opened && (
        <FitPhoto
          photo={opened}
          busy={working}
          error={photoError}
          onBack={closeFitting}
          onUse={(fit, circle) => void use(opened, fit, circle)}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  whole: { flex: 1 },
  avatar: { alignSelf: 'center', alignItems: 'center', gap: 12 },
  pen: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: colors.screen,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blue,
  },
  photoText: { fontSize: 16, fontWeight: '600', color: colors.accent },
  label: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  audience: { minHeight: 64, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tint,
  },
  name: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  open: { width: 23, height: 23, margin: 1.5, borderRadius: 12, borderWidth: 2, borderColor: colors.textSecondary },
}));
