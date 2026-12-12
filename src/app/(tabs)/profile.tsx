import { useTabBarSpace } from '@/components/navigation/GlassTabBar';
import { ProfileView } from '@/components/profile/ProfileView';
import { Header, IconButton, Screen } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

export default function ProfileScreen() {
  const meId = useAppStore((s) => s.meId);
  const bottom = useTabBarSpace();
  return (
    <Screen>
      <Header title="Hồ sơ" right={<IconButton icon="settings-outline" label="Cài đặt" />} />
      <ProfileView userId={meId} bottomPadding={bottom} />
    </Screen>
  );
}
