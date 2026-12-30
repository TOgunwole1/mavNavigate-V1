import { Text, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { Heading } from '@/components/market/details-form';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';

const NOT_ALLOWED = [
  'Weapons, ammunition and fireworks',
  'Alcohol, tobacco, vapes, drugs and prescription medicine',
  'IDs, parking permits, accounts and passwords',
  'Finished assignments, exams and answer keys',
  'Stolen or counterfeit goods, and live animals',
];

/** Before a student's first listing. */
export function SellRules({ onClose, onUnderstand }: { onClose: () => void; onUnderstand: () => void }) {
  const styles = useStyles();
  return (
    <FormPage
      title="Before you sell"
      leave="close"
      onLeave={onClose}
      footer={<Button label="I understand" onPress={onUnderstand} />}>
      <View>
        <Heading text="These aren’t allowed" />
        <Rows>
          {NOT_ALLOWED.map((text, index) => (
            <Row key={text} first={index === 0} icon={{ name: 'close', circle: 'dangerSoft', on: 'dangerText' }} title={text} />
          ))}
        </Rows>
        <Text style={styles.note}>You’ll see this once, before your first listing.</Text>
      </View>
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  note: { marginTop: 14, marginHorizontal: 4, fontSize: 14, color: colors.textSecondary },
}));
