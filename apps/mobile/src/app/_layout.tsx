import { DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, View } from 'react-native';

import { NewCompFab } from '@/components/fab';
import { Icon } from '@/components/icon';
import { colors } from '@/lib/theme';

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.brand, background: colors.bg, card: colors.card, text: colors.text },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerTintColor: colors.text, headerTitleStyle: { fontWeight: '700' } }}>
          <Stack.Screen
            name="index"
            options={{
              title: 'AutoComps',
              headerRight: () => (
                <Pressable accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/settings')}>
                  <Icon name="settings" color={colors.text} />
                </Pressable>
              ),
            }}
          />
          <Stack.Screen name="new" options={{ title: 'New autocomp', presentation: 'modal' }} />
          <Stack.Screen name="comp/[id]/index" options={{ title: 'Autocomp' }} />
          <Stack.Screen name="comp/[id]/learn" options={{ title: 'Learn more' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack>
        <NewCompFab />
      </View>
    </ThemeProvider>
  );
}
