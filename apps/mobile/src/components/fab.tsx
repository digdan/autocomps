import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/lib/theme';

import { Icon } from './icon';

/** The "+" button that starts a new autocomp. Lives in the root layout so it is on every screen. */
export function NewCompFab() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  if (pathname === '/new') return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New autocomp"
      onPress={() => router.push('/new')}
      style={({ pressed }) => [
        styles.fab,
        { bottom: insets.bottom + 20, right: insets.right + 20 },
        pressed && { transform: [{ scale: 0.95 }], backgroundColor: colors.brandDark },
      ]}>
      <Icon name="add" size={34} color="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
