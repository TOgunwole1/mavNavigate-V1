import { useRouter } from 'expo-router';

import { GraduationStep } from '@/components/sign-in/graduation';
import { useMyAccount } from '@/lib/account';

export default function ChangeGraduationScreen() {
  const router = useRouter();
  const account = useMyAccount();
  const done = () => router.back();
  if (!account) return null;
  return <GraduationStep saved={account.graduation} leave="back" onLeave={done} onSaved={done} />;
}
