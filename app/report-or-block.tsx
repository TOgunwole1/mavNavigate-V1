import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Rows, Sheet } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { report, socialFailure } from '@/lib/board';
import { block } from '@/lib/blocks';
import { reportInMarket } from '@/lib/listings';
import type { MarketKind, MarketReason } from '@/lib/market';
import type { Kind, Reason } from '@/lib/social';

const TITLES: Record<Kind | MarketKind, string> = {
  post: 'Report this post',
  comment: 'Report this comment',
  profile: 'Report this profile',
  message: 'Report this message',
  chat: 'Report this chat',
  listing: 'Report this listing',
  marketMessage: 'Report this message',
};

const REASONS: { reason: Reason; label: string }[] = [
  { reason: 'harassment', label: 'Harassment or hate' },
  { reason: 'sexual_or_violent', label: 'Sexual or violent' },
  { reason: 'spam', label: 'Spam' },
  { reason: 'other', label: 'Something else' },
];

const MARKET_REASONS: { reason: MarketReason; label: string }[] = [
  { reason: 'prohibited_item', label: 'Prohibited item' },
  { reason: 'scam_or_fake', label: 'Scam or fake' },
  { reason: 'offensive', label: 'Offensive' },
  { reason: 'other', label: 'Something else' },
];

const isMarket = (kind: Kind | MarketKind): kind is MarketKind => kind === 'listing' || kind === 'marketMessage';

type Params = { kind: Kind | MarketKind; id: string; studentId: string; alias: string };

/** The page behind notices for itself that the thing is gone, and closes if that was all it showed. */
export default function ReportOrBlockScreen() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const { kind, id, studentId, alias } = useLocalSearchParams<Params>();
  const [picked, setPicked] = useState<Reason | MarketReason | null>(null);
  const { busy, error, submit } = useSubmit(socialFailure);

  const finish = async (work: () => Promise<unknown>) => {
    if (await submit(work)) router.back();
  };

  // Each kind only ever offers its own service's reasons.
  const send = (reason: Reason | MarketReason) =>
    isMarket(kind) ? reportInMarket(kind, Number(id), reason as MarketReason) : report(kind, Number(id), reason as Reason);

  return (
    <Sheet
      title={TITLES[kind]}
      subtitle="It disappears for you right away. They won’t know it was you."
      onClose={() => router.back()}
      height={0.45}
      footer={
        <View style={styles.buttons}>
          {error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <Button
            label="Send report"
            kind="danger"
            disabled={busy || !picked}
            onPress={() => picked && void finish(() => send(picked))}
          />
          {/* A chat's menu has its own Block user. */}
          {kind !== 'chat' && (
            <Button
              label={`Block ${alias}`}
              kind="softDanger"
              disabled={busy}
              onPress={() => void finish(() => block(Number(studentId)))}
            />
          )}
        </View>
      }>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reason">
        <Rows>
          {(isMarket(kind) ? MARKET_REASONS : REASONS).map(({ reason, label }, index) => {
            const chosen = reason === picked;
            return (
              <Pressable
                key={reason}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                disabled={busy}
                android_ripple={{ color: colors.soft }}
                onPress={() => setPicked(reason)}
                style={({ pressed }) => [
                  styles.reason,
                  index > 0 && styles.divided,
                  pressed && Platform.OS !== 'android' && styles.pressed,
                ]}>
                <Text style={styles.label}>{label}</Text>
                {chosen ? <Icon name="clear" size={26} color="accent" filled /> : <View style={styles.circle} />}
              </Pressable>
            );
          })}
        </Rows>
        {kind === 'chat' && (
          <Text style={styles.note}>To report one message, touch and hold it in the chat.</Text>
        )}
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  reason: { minHeight: 56, paddingLeft: 18, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  label: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
  circle: { width: 23, height: 23, margin: 1.5, borderRadius: 12, borderWidth: 2, borderColor: colors.textSecondary },
  note: { marginTop: 10, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  buttons: { gap: 8 },
  error: { marginHorizontal: 4, fontSize: 15, lineHeight: 21, color: colors.errorText },
}));
