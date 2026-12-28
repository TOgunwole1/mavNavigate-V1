import { useRouter } from 'expo-router';

import { FormPage } from '@/components/form-page';
import { Rules } from '@/components/sign-in/terms';

/** The same short list as at sign-up, until the full terms are written. */
export default function TermsScreen() {
  const router = useRouter();
  return (
    <FormPage title="Terms of use" leave="back" onLeave={() => router.back()}>
      <Rules />
    </FormPage>
  );
}
