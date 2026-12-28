import { useRouter } from 'expo-router';

import { AliasStep } from '@/components/sign-in/alias';
import { useMyAccount } from '@/lib/account';

export default function ChangeAliasScreen() {
  const router = useRouter();
  const account = useMyAccount();
  if (!account) return null;
  return <AliasStep saved={account.alias} onClose={() => router.back()} />;
}
