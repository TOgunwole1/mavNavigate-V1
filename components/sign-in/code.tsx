import { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View, type TextInputInstance } from 'react-native';

import { FormPage } from '@/components/form-page';
import { Button } from '@/components/ui/button';
import { Settings } from '@/constants/settings';
import { NightColors } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { sendCode, signIn } from '@/lib/account';

const LENGTH = 6;

export function CodeStep({ email, onBack }: { email: string; onBack: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const input = useRef<TextInputInstance>(null);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(1);
  /** Which code was sent long enough ago to ask for another. */
  const [waited, setWaited] = useState(0);
  const { busy, error, submit, clearError } = useSubmit();

  useEffect(() => {
    const timer = setTimeout(() => setWaited(sent), Settings.signIn.newCodeAfterMs);
    return () => clearTimeout(timer);
  }, [sent]);

  const empty = () => {
    input.current?.clear();
    setCode('');
  };
  const go = async () => {
    // Once it's accepted, the next question takes this screen's place.
    if (code.length === LENGTH && !(await submit(() => signIn(email, code)))) empty();
  };
  const sendAgain = async () => {
    if (!(await submit(() => sendCode(email)))) return;
    empty();
    setSent(sent + 1);
  };

  return (
    <FormPage
      title="Enter your code"
      intro={`We sent 6 digits to ${email}. The code works for 10 minutes.`}
      leave="back"
      onLeave={onBack}
      footer={<Button label="Continue" disabled={busy || code.length < LENGTH} onPress={go} />}>
      <View>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.boxes}>
          {Array.from({ length: LENGTH }, (_, index) => (
            <View key={index} style={[styles.box, index === code.length && styles.next]}>
              <Text allowFontScaling={false} style={styles.digit}>
                {code[index] ?? ''}
              </Text>
            </View>
          ))}
        </View>
        {/* Lies over the boxes, unseen, so one field takes typing, pasting and the phone's own suggestion. */}
        <TextInput
          keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
          ref={input}
          accessibilityLabel="6-digit code"
          autoFocus
          autoComplete="one-time-code"
          caretHidden
          inputMode="numeric"
          maxLength={LENGTH}
          textContentType="oneTimeCode"
          style={styles.input}
          onChangeText={(text) => {
            setCode(text.replace(/\D/g, ''));
            clearError();
          }}
          onSubmitEditing={go}
        />
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : (
        sent > 1 && <Text style={styles.note}>We sent a new code. The old one no longer works.</Text>
      )}
      <Button label="Send a new code" kind="secondary" disabled={busy || waited < sent} onPress={sendAgain} />
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  boxes: { flexDirection: 'row', gap: 8 },
  box: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.card,
    backgroundColor: colors.card,
  },
  next: { borderColor: colors.accent },
  digit: { fontSize: 28, fontWeight: '700', color: colors.text },
  input: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.02, color: 'transparent' },
  error: { marginHorizontal: 4, fontSize: 15, lineHeight: 21, color: colors.errorText },
  note: { marginHorizontal: 4, fontSize: 15, lineHeight: 21, color: colors.textSecondary },
}));
