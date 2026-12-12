import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { colors } from '@/theme';

SystemUI.setBackgroundColorAsync(colors.bg);

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.accent, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="light" />
      {/* mọi màn hình dọc; riêng /watch (xem video ngang toàn màn hình) xoay ngang */}
      <Stack screenOptions={{ headerShown: false, orientation: 'portrait_up', contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="video/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen name="user/[id]" />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="watch/[id]" options={{ animation: 'fade', orientation: 'landscape', statusBarHidden: true }} />
      </Stack>
    </ThemeProvider>
  );
}
