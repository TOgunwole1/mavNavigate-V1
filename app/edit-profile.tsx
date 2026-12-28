import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { MembersOnly } from '@/components/members-only';
import { Rows } from '@/components/pulse/sheet';
import { AliasField, useAlias } from '@/components/sign-in/alias-field';
import { ListState } from '@/components/social/list-state';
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
import { loadMyProfile, saveMyProfile, useMyProfile } from '@/lib/my-profile';
import type { MyProfile } from '@/lib/social';

const MOST = Settings.social.aboutMost;

const AUDIENCES: { visibleTo: MyProfile['visibleTo']; label: string; icon: IconName }[] = [
  { visibleTo: 'students', label: 'All students', icon: 'public' },
  { visibleTo: 'connections', label: 'My connections only', icon: 'social' },
];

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
  const { busy, error, submit, clearError } = useSubmit(socialFailure);

  const save = async () => {
    setAliasError(null);
    const worked = await submit(async () => {
      // First, since it can be taken: then nothing else is saved either.
      if (field.changed)
        await saveAlias(field.alias).catch((failure) => {
          if (failure instanceof ApiError && failure.code.startsWith('alias_')) setAliasError(failure.message);
          throw failure;
        });
      await saveMyProfile(about, visibleTo);
    });
    if (worked) onClose();
  };

  return (
    <FormPage
      title="Edit profile"
      leave="close"
      onLeave={onClose}
      error={aliasError ? null : error}
      footer={<Button label="Save" disabled={busy || (field.changed && !field.canSave)} onPress={() => void save()} />}>
      <View style={styles.avatar}>
        <Avatar alias={field.alias} size={84} studentId={profile.studentId} />
      </View>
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
  );
}

const useStyles = makeStyles((colors) => ({
  avatar: { alignItems: 'center' },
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
