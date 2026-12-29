import { useRouter } from 'expo-router';
import { Alert, Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { makeStyles, useColors } from '@/hooks/useColors';
import { socialFailure } from '@/lib/board';
import type { Author, Kind } from '@/lib/social';

type Props = {
  kind: Kind;
  id: number;
  author: Author;
  /** For the student's own: deletes it. Without it, the dots report or block. */
  onDelete?: () => Promise<unknown>;
};

const DELETE = {
  post: { title: 'Delete this post?', body: 'Its photos, comments and likes go too. This can’t be undone.' },
  comment: { title: 'Delete this comment?', body: 'Its replies go too. This can’t be undone.' },
};

/** The three dots on a post, a comment and a profile. A chat has `ChatMenu`. */
export function MoreButton({ kind, id, author, onDelete }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();

  const ask = (remove: () => Promise<unknown>) => {
    const { title, body } = DELETE[kind === 'comment' ? 'comment' : 'post'];
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void remove().catch((error) => Alert.alert('It wasn’t deleted', socialFailure(error))),
      },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={onDelete ? `Delete your ${kind}` : 'Report or block'}
      android_ripple={{ color: colors.soft, borderless: true }}
      onPress={() =>
        onDelete
          ? ask(onDelete)
          : router.navigate({
              pathname: '/report-or-block',
              params: { kind, id: `${id}`, studentId: `${author.studentId}`, alias: author.alias },
            })
      }
      style={styles.button}>
      <Icon name="more" size={20} color="textSecondary" />
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
