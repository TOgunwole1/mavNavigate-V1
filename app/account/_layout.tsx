import { Stack, useNavigation } from 'expo-router';
import { useEffect } from 'react';

import { useAccount } from '@/lib/account';
import { clearBlocks } from '@/lib/blocks';

/** The account screens close together: signing out or deleting the account ends all of them. */
export default function AccountLayout() {
  const navigation = useNavigation();
  const signedIn = useAccount().status === 'in';

  // Signed out here, or by Accounts while this was open.
  useEffect(() => {
    if (!signedIn) navigation.goBack();
  }, [navigation, signedIn]);
  useEffect(() => clearBlocks, []);

  if (!signedIn) return null;
  return <Stack screenOptions={{ headerShown: false }} />;
}
