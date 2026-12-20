import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { MediaThumb } from '@/components/media-thumb';
import { Button, text } from '@/components/ui';
import type { LocalMedia } from '@/lib/db';
import { MAX_MEDIA, pickMedia, type PickSource } from '@/lib/media';
import { startComp } from '@/lib/runner';
import { useSettings } from '@/lib/settings';
import { colors, radius, space } from '@/lib/theme';

function parseAmount(value: string): number | null {
  const cleaned = value.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export default function NewCompScreen() {
  const settings = useSettings();
  const insets = useSafeAreaInsets();
  const [media, setMedia] = useState<LocalMedia[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [otherCost, setOtherCost] = useState('');
  const [picking, setPicking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const add = async (source: PickSource) => {
    setPicking(true);
    try {
      const picked = await pickMedia(source, MAX_MEDIA - media.length);
      setMedia((m) => [...m, ...picked].slice(0, MAX_MEDIA));
    } catch (err) {
      Alert.alert('Could not add media', err instanceof Error ? err.message : String(err));
    } finally {
      setPicking(false);
    }
  };

  const submit = async () => {
    const askingPrice = parseAmount(price);
    if (!media.length && !title.trim() && !description.trim()) {
      Alert.alert('Add a photo or description', 'AutoComps needs at least a photo, a title or a description to identify the item.');
      return;
    }
    if (askingPrice === null && !media.length) {
      Alert.alert('Add the price', 'Enter the asking price, or add a photo of the price tag. Use 0 if it is free.');
      return;
    }
    setSubmitting(true);
    try {
      const id = await startComp(
        {
          title: title.trim(),
          description: description.trim(),
          askingPrice,
          acquisitionCost: parseAmount(otherCost) ?? 0,
          currencyCode: settings.currencyCode,
        },
        media,
      );
      router.replace({ pathname: '/comp/[id]', params: { id } });
    } catch (err) {
      setSubmitting(false);
      Alert.alert('Could not start the autocomp', err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={text.label}>Photos and videos</Text>
        <Text style={text.muted}>Get labels, model numbers, maker&apos;s marks and any damage in frame.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mediaRow}>
          {media.map((m, i) => (
            <View key={m.uri}>
              <MediaThumb media={m} size={88} />
              <Pressable
                accessibilityLabel="Remove"
                hitSlop={8}
                style={styles.remove}
                onPress={() => setMedia((all) => all.filter((_, j) => j !== i))}>
                <Icon name="close" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
          {media.length < MAX_MEDIA ? (
            <>
              <AddTile icon="camera" label="Photo" onPress={() => add('camera-photo')} disabled={picking} />
              <AddTile icon="video" label="Video" onPress={() => add('camera-video')} disabled={picking} />
              <AddTile icon="library" label="Library" onPress={() => add('library')} disabled={picking} />
            </>
          ) : null}
        </ScrollView>

        <Field label="Offer / asking price" hint="Leave blank to read it from a price tag in your photos.">
          <View style={styles.moneyInput}>
            <Text style={styles.currency}>{settings.currencyCode}</Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1, borderWidth: 0 }]}
              placeholderTextColor={colors.muted}
            />
          </View>
        </Field>

        <Field label="Title" hint="Optional. Leave blank and AutoComps will identify it from the photos.">
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Pyrex mixing bowl, turquoise"
            style={styles.input}
            placeholderTextColor={colors.muted}
          />
        </Field>

        <Field label="Description" hint="Anything you know: markings, what works, what's missing, the seller's story.">
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Powers on, no remote. Small chip on the base."
            multiline
            style={[styles.input, styles.multiline]}
            placeholderTextColor={colors.muted}
          />
        </Field>

        <Field label="Other costs to get it" hint="Optional: delivery, buyer's premium, gas.">
          <View style={styles.moneyInput}>
            <Text style={styles.currency}>{settings.currencyCode}</Text>
            <TextInput
              value={otherCost}
              onChangeText={setOtherCost}
              placeholder="0.00"
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1, borderWidth: 0 }]}
              placeholderTextColor={colors.muted}
            />
          </View>
        </Field>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button label="Run autocomp" onPress={submit} loading={submitting} disabled={picking} />
      </View>
    </KeyboardAvoidingView>
  );
}

function AddTile({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()}`}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.addTile, (pressed || disabled) && { opacity: 0.6 }]}>
      <Icon name={icon} size={26} color={colors.brand} />
      <Text style={styles.addLabel}>{label}</Text>
    </Pressable>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={text.label}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      {children}
      {hint ? <Text style={text.muted}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xl },
  mediaRow: { gap: space.sm, paddingVertical: space.xs },
  addTile: {
    width: 88,
    height: 88,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.brand,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addLabel: { fontSize: 13, fontWeight: '600', color: colors.brand },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontSize: 16,
    color: colors.text,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  moneyInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingLeft: space.md,
  },
  currency: { fontSize: 16, fontWeight: '600', color: colors.muted },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
