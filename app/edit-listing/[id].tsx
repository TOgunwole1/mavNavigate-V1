import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { FormPage } from '@/components/form-page';
import { DetailsForm } from '@/components/market/details-form';
import { MarketOnly } from '@/components/market/market-only';
import { Message } from '@/components/message-screen';
import { ListState } from '@/components/social/list-state';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { useListing } from '@/hooks/useListing';
import { useSubmit } from '@/hooks/useSubmit';
import { editListing } from '@/lib/listings';
import { detailsOf, missingText, type Details, type Listing } from '@/lib/market';

export default function EditListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MarketOnly>
      <EditListing key={id} listingId={Number(id)} />
    </MarketOnly>
  );
}

function EditListing({ listingId }: { listingId: number }) {
  const router = useRouter();
  const { found, retry } = useListing(listingId);
  // The editor starts from the first answer. A later one doesn't undo what the student typed.
  if (found.status === 'ready') return <Editor listing={found.listing} />;
  return (
    <FormPage title="Edit listing" leave="close" onLeave={() => router.back()}>
      {found.status === 'missing' ? (
        <Message emoji="noMatch" heading="That listing isn’t available" />
      ) : (
        <ListState status={found.status === 'failed' ? 'failed' : 'loading'} emoji="market" what="The listing" onRetry={retry} />
      )}
    </FormPage>
  );
}

function Editor({ listing }: { listing: Listing }) {
  const styles = useStyles();
  const router = useRouter();
  const [details, setDetails] = useState<Details>(() => detailsOf(listing));
  const { busy, error, submit } = useSubmit();
  const missing =
    details.title.trim() === '' || details.price.trim() === ''
      ? 'Add a title and a price to save.'
      : // Its photos stay as they are, so they never count as missing.
        missingText(details, 1);

  const save = async () => {
    if (await submit(() => editListing(listing.listingId, details))) router.back();
  };

  return (
    <DetailsForm
      title="Edit listing"
      details={details}
      busy={busy}
      onChange={(part) => setDetails((before) => ({ ...before, ...part }))}
      onClose={() => router.back()}
      footer={
        <>
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : (
            <Text style={styles.note}>
              {missing ?? 'Photos can’t be changed. To use others, remove this listing and post it again.'}
            </Text>
          )}
          <Button label={busy ? 'Saving…' : 'Save'} disabled={busy || missing !== null} onPress={() => void save()} />
        </>
      }
    />
  );
}

const useStyles = makeStyles((colors) => ({
  note: { marginBottom: 2, fontSize: 14, lineHeight: 20, textAlign: 'center', color: colors.textSecondary },
  error: { marginHorizontal: 4, fontSize: 15, lineHeight: 21, color: colors.errorText },
}));
