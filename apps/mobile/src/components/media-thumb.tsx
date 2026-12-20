import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { LocalMedia } from '@/lib/db';
import { colors, radius } from '@/lib/theme';

import { Icon } from './icon';

/** A photo thumbnail, or a placeholder tile for videos. */
export function MediaThumb({ media, size }: { media: LocalMedia | undefined; size: number }) {
  const box = { width: size, height: size, borderRadius: radius.sm };
  if (!media) {
    return (
      <View style={[styles.tile, box]}>
        <Icon name="camera" size={size * 0.4} color={colors.muted} />
      </View>
    );
  }
  if (media.kind === 'video') {
    return (
      <View style={[styles.tile, box, { backgroundColor: '#1d2420' }]}>
        <Icon name="play" size={size * 0.4} color="#fff" />
      </View>
    );
  }
  return <Image source={{ uri: media.uri }} style={box} contentFit="cover" transition={150} />;
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.neutralSoft, alignItems: 'center', justifyContent: 'center' },
});
