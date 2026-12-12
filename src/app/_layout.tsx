import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { colors } from '@/theme';

SystemUI.setBackgroundColorAsync(colors.bg);
// app luôn dọc; chỉ khi xem toàn màn hình video ngang mới mở xoay (src/lib/orientation.ts)
ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.accent, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="video/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen name="user/[id]" />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
      </Stack>
    </ThemeProvider>
  );
}
