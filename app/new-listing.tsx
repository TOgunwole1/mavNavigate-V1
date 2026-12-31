import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { DetailsForm, Heading } from '@/components/market/details-form';
import { MarketOnly } from '@/components/market/market-only';
import { SellRules } from '@/components/market/sell-rules';
import { NotSent } from '@/components/not-sent';
import { PhotoPicker } from '@/components/photo-picker';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { missingText } from '@/lib/market';
import { addListingPhotos, changeDetails, publishListing, removeListingPhoto, useNewListing } from '@/lib/new-listing';
import { hasSeenRules, rulesSeen } from '@/lib/sell-rules';

export default function NewListingScreen() {
  const styles = useStyles();
  const router = useRouter();
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => void hasSeenRules().then(setSeen), []);

  return (
    <MarketOnly>
      {seen === null ? (
        <View style={styles.screen} />
      ) : seen ? (
        <NewListing />
      ) : (
        <SellRules
          onClose={() => router.back()}
          onUnderstand={() => {
            void rulesSeen();
            setSeen(true);
          }}
        />
      )}
    </MarketOnly>
  );
}

function NewListing() {
  const styles = useStyles();
  const router = useRouter();
  const { details, photos, refused } = useNewListing();
  const [adding, setAdding] = useState(false);
  const { busy, error, submit, clearError } = useSubmit();
  const missing = missingText(details, photos.length);

  const post = async () => {
    // Back to My listings if it's under this, else in place of this.
    if (await submit(publishListing)) router.dismissTo('/my-listings');
  };

  return (
    <DetailsForm
      title="New listing"
      details={details}
      busy={busy}
      onChange={changeDetails}
      // The draft stays for next time.
      onClose={() => router.back()}
      footer={
        <>
          {error ? (
            <NotSent title="Your listing wasn’t posted" error={error} refused={refused} />
          ) : (
            missing && <Text style={styles.missing}>{missing}</Text>
          )}
          <Button
            label={busy ? 'Posting…' : 'Post listing'}
            disabled={busy || adding || missing !== null}
            onPress={() => void post()}
          />
        </>
      }>
      <View>
        <Heading text="Photos" small="1 to 4" />
        <PhotoPicker
          wide
          photos={photos}
          refused={refused}
          busy={busy}
          adding={adding}
          onAdding={setAdding}
          onAdd={addListingPhotos}
          onRemove={(id) => {
            removeListingPhoto(id);
            clearError();
          }}
        />
      </View>
    </DetailsForm>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  missing: { marginBottom: 2, fontSize: 14, textAlign: 'center', color: colors.textSecondary },
}));
