import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { MoreButton } from '@/components/social/more-button';
import { PhotoStrip } from '@/components/social/photo-strip';
import { Byline, LikePill, Pill } from '@/components/social/post-parts';
import { makeStyles } from '@/hooks/useColors';
import { deletePost, likePost } from '@/lib/board';
import { buildingNamed } from '@/lib/buildings';
import { selectBuilding } from '@/lib/map-selection';
import type { FeedItem } from '@/lib/social';

type Props = {
  item: FeedItem;
  now: number;
  /** For a list that isn't the feed and keeps its own copy. */
  onLiked?: (on: boolean) => void;
  onAuthor?: () => void;
};

/** One post in the feed: its headline and at most two more lines. */
export function PostRow({ item, now, onLiked, onAuthor }: Props) {
  const styles = useStyles();
  const router = useRouter();
  const { postId, headline, preview, photos, likeCount, likedByMe, commentCount, buildingName } = item;
  const building = buildingName === null ? null : buildingNamed(buildingName);
  const open = () => router.push(`/post/${postId}`);

  return (
    <View style={styles.post}>
      <Byline
        author={item.author}
        postedAt={item.postedAt}
        now={now}
        mine={item.mine}
        hidden={item.hidden}
        onPress={onAuthor}
        more={
          <MoreButton
            kind="post"
            id={postId}
            author={item.author}
            onDelete={item.mine ? () => deletePost(postId) : undefined}
          />
        }
      />
      <Pressable accessibilityRole="button" accessibilityHint="Opens the post" onPress={open} style={styles.words}>
        <Text numberOfLines={3} style={styles.headline}>
          {headline}
        </Text>
        {preview ? (
          <Text numberOfLines={2} style={styles.preview}>
            {preview}
          </Text>
        ) : null}
      </Pressable>
      {photos.length > 0 && (
        <View style={styles.photos}>
          <PhotoStrip paths={photos} height={216} onPress={open} />
        </View>
      )}
      <View style={styles.pills}>
        <LikePill count={likeCount} on={likedByMe} onPress={() => likePost(postId, !likedByMe, onLiked)} />
        <Pill
          icon="comments"
          text={`${commentCount}`}
          label={commentCount === 1 ? '1 comment' : `${commentCount} comments`}
          onPress={open}
        />
        {building ? (
          <Pill
            icon="place"
            text={building.name}
            label={building.name}
            hint="Shows it on the map"
            onPress={() => {
              selectBuilding({ id: building.id, center: true });
              router.navigate('/map');
              router.navigate('/building');
            }}
          />
        ) : (
          buildingName !== null && <Text style={styles.place}>{buildingName}</Text>
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  post: {
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  words: { paddingTop: 4, paddingBottom: 10 },
  headline: { fontSize: 19, lineHeight: 24, fontWeight: '700', color: colors.text },
  preview: { marginTop: 4, fontSize: 16, lineHeight: 23, color: colors.textSecondary },
  photos: { marginHorizontal: -16, marginBottom: 12 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  place: { fontSize: 15, color: colors.textSecondary },
}));
