import { FormPage } from '@/components/form-page';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/icon-names';
import { useSubmit } from '@/hooks/useSubmit';
import { acceptTerms } from '@/lib/account';

const RULES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'like', title: 'Be decent', text: 'No harassment, hate or sexual content.' },
  { icon: 'market', title: 'Sell only what’s allowed', text: 'You’ll see the list before your first listing.' },
  {
    icon: 'report',
    title: 'Students keep it clean',
    text: 'Posts and listings hide automatically when several students report them.',
  },
  {
    icon: 'chat',
    title: 'Chats are private, not secret',
    text: 'Other students can’t read them, but they aren’t end-to-end encrypted.',
  },
];

export const Rules = () => (
  <Rows>
    {RULES.map(({ icon, title, text }, index) => (
      <Row
        key={title}
        first={index === 0}
        icon={{ name: icon, circle: 'tint', on: 'heading' }}
        title={title}
        lines={[text]}
      />
    ))}
  </Rows>
);

/** TODO: "Read the full terms" goes under the list once they're written, before testers join. */
export function TermsStep({ onClose, onMap }: { onClose: () => void; onMap: () => void }) {
  const { busy, error, submit } = useSubmit();
  return (
    <FormPage
      title="Before you join"
      leave="close"
      onLeave={onClose}
      error={error}
      footer={
        <>
          <Button label="I agree" disabled={busy} onPress={() => submit(acceptTerms)} />
          <Button label="Not now" kind="secondary" disabled={busy} onPress={onMap} />
        </>
      }>
      <Rules />
    </FormPage>
  );
}
