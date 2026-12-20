import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** iOS SF Symbol and Android Material Symbol for each icon the app uses. */
const ICONS = {
  add: { ios: 'plus', android: 'add', web: 'add' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  camera: { ios: 'camera', android: 'photo_camera', web: 'photo_camera' },
  video: { ios: 'video', android: 'videocam', web: 'videocam' },
  library: { ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  external: { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' },
  idea: { ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  retry: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  question: { ios: 'questionmark.circle', android: 'help', web: 'help' },
  play: { ios: 'play.circle.fill', android: 'play_circle', web: 'play_circle' },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

const FALLBACK: Partial<Record<IconName, string>> = { add: '+', close: '×', chevron: '›' };

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <SymbolView
      name={ICONS[name] as SymbolName}
      size={size}
      tintColor={color}
      fallback={<Text style={{ fontSize: size, color, lineHeight: size + 2 }}>{FALLBACK[name] ?? '•'}</Text>}
    />
  );
}
