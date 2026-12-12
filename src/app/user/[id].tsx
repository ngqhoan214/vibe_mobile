import { useLocalSearchParams } from 'expo-router';
import { ProfileView } from '@/components/profile/ProfileView';
import { EmptyState, Header, IconButton, Screen } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAppStore((s) => s.users[id]);
  return (
    <Screen>
      <Header back title={user ? `@${user.username}` : ''} right={<IconButton icon="ellipsis-horizontal" label="Tùy chọn" />} />
      {user ? <ProfileView userId={id} /> : <EmptyState icon="person-outline" title="Không tìm thấy người dùng" />}
    </Screen>
  );
}
