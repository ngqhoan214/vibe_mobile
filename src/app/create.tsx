import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button, EmptyState, Header, IconButton, Screen, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { dbEnabled, MAX_UPLOAD_BYTES } from '@/services/db';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography } from '@/theme';

const MAX_SECONDS = 180;
const MAX_CAPTION = 300;

function Preview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={styles.preview} contentFit="cover" nativeControls={false} />;
}

export default function CreateScreen() {
  const [uri, setUri] = useState<string | null>(null);
  /** kích thước video đã chọn → tự nhận diện video ngang */
  const [size, setSize] = useState<{ width?: number; height?: number }>({});
  const [mime, setMime] = useState<string | undefined>();
  const [caption, setCaption] = useState('');
  const [posting, setPosting] = useState(false);

  const pick = async (source: 'library' | 'camera') => {
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['videos'],
      videoMaxDuration: MAX_SECONDS,
      quality: 1,
      // iOS xuất lại 720p H.264 → nhẹ hơn nhiều lần, tải lên nhanh, tiết kiệm dung lượng gói Free
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    };
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return Alert.alert('Cần quyền camera', 'Hãy cấp quyền camera trong Cài đặt để quay video.');
    }
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const asset = !res.canceled ? res.assets[0] : undefined;
    if (!asset) return;
    if (dbEnabled && asset.fileSize && asset.fileSize > MAX_UPLOAD_BYTES) {
      haptic.error();
      return Alert.alert('Video quá lớn', `Video sau khi nén vẫn ${Math.round(asset.fileSize / 1048576)} MB (tối đa 50 MB). Hãy chọn video ngắn hơn.`);
    }
    haptic.success();
    setUri(asset.uri);
    setMime(asset.mimeType ?? undefined);
    setSize({ width: asset.width || undefined, height: asset.height || undefined });
  };

  const publish = () => {
    if (!uri) return;
    setPosting(true);
    // vào feed ngay (phát từ file trên máy); tải lên máy chủ chạy nền — docs/design/06-upload-video.md
    useAppStore.getState().publishVideo({ uri, mime, caption, ...size });
    haptic.success();
    setPosting(false);
    router.dismissTo('/profile');
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Header title="Tạo video" right={<IconButton icon="close" label="Đóng" onPress={() => router.back()} />} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!uri ? (
          <View style={styles.center}>
            <EmptyState icon="videocam-outline" title="Chia sẻ khoảnh khắc" message={`Quay hoặc chọn video dọc, tối đa ${MAX_SECONDS / 60} phút.`} />
            <View style={styles.actions}>
              <Button title="Quay video" icon="camera-outline" onPress={() => pick('camera')} />
              <Button title="Chọn từ thư viện" variant="secondary" icon="images-outline" onPress={() => pick('library')} />
            </View>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.form} keyboardDismissMode="interactive">
            <View style={styles.previewWrap}>
              <Preview uri={uri} />
              <IconButton icon="refresh" label="Chọn video khác" glass onPress={() => setUri(null)} style={styles.swap} />
            </View>
            <View style={styles.captionBox}>
              <TextInput
                value={caption}
                onChangeText={(t) => setCaption(t.slice(0, MAX_CAPTION))}
                placeholder="Mô tả video của bạn... thêm #hashtag"
                placeholderTextColor={colors.textTertiary}
                style={styles.caption}
                multiline
                keyboardAppearance="dark"
                selectionColor={colors.accent}
              />
              <Text variant="micro" tone="tertiary" style={styles.counter}>
                {caption.length}/{MAX_CAPTION}
              </Text>
            </View>
            <View style={styles.hint}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textTertiary} />
              <Text variant="caption" tone="tertiary" style={styles.flex}>
                {dbEnabled
                  ? 'Video sẽ tải lên máy chủ ở chế độ nền — xem tiến trình ngay trên video trong Hồ sơ. Mọi người thấy video khi mở app.'
                  : 'Chưa kết nối máy chủ: video chỉ lưu trên thiết bị này.'}
              </Text>
            </View>
            <Button title="Đăng" icon="paper-plane-outline" onPress={publish} loading={posting} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl },
  actions: { gap: spacing.md },
  form: { padding: spacing.lg, gap: spacing.lg },
  previewWrap: { alignSelf: 'center', width: '60%', aspectRatio: 9 / 16, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
  preview: { flex: 1 },
  swap: { position: 'absolute', top: spacing.sm, right: spacing.sm },
  captionBox: { borderRadius: radius.md, backgroundColor: colors.surfaceRaised, padding: spacing.md },
  caption: { color: colors.text, minHeight: 96, textAlignVertical: 'top', ...typography.body },
  counter: { alignSelf: 'flex-end' },
  hint: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
});
