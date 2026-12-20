import type { ModelOption } from '@autocomps/core';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Section, text } from '@/components/ui';
import { fetchModels } from '@/lib/api';
import { DEFAULT_APP_SETTINGS, saveSettings, useSettings } from '@/lib/settings';
import { colors, radius, space } from '@/lib/theme';

const num = (v: string, fallback: number) => {
  const n = Number(v.replace(/[^0-9.]/g, ''));
  return v.trim() === '' || !Number.isFinite(n) ? fallback : n;
};

export default function SettingsScreen() {
  const s = useSettings();
  const [serverUrl, setServerUrl] = useState(s.serverUrl);
  const [accessToken, setAccessToken] = useState(s.accessToken);
  const [currencyCode, setCurrencyCode] = useState(s.currencyCode);
  const [target, setTarget] = useState(String(s.targetMarkupPercent));
  const [fee, setFee] = useState(String(s.marketplaceFeePercent));
  const [flatFee, setFlatFee] = useState(String(s.flatFeePerOrder));
  const [model, setModel] = useState(s.model);
  const [models, setModels] = useState<ModelOption[] | null>(null);
  const [modelsError, setModelsError] = useState<string | null>(null);

  const loadModels = useCallback(() => {
    fetchModels()
      .then((r) => setModels(r.models))
      .catch((err) => setModelsError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const retryModels = () => {
    setModelsError(null);
    loadModels();
  };

  const save = () => {
    const code = currencyCode.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      Alert.alert('Currency', 'Use a 3-letter currency code such as USD, CAD or GBP.');
      return;
    }
    const feePercent = num(fee, DEFAULT_APP_SETTINGS.marketplaceFeePercent);
    if (feePercent >= 100) {
      Alert.alert('Marketplace fee', 'The fee must be under 100%.');
      return;
    }
    saveSettings({
      serverUrl: serverUrl.trim() || DEFAULT_APP_SETTINGS.serverUrl,
      accessToken: accessToken.trim(),
      currencyCode: code,
      targetMarkupPercent: num(target, DEFAULT_APP_SETTINGS.targetMarkupPercent),
      marketplaceFeePercent: feePercent,
      flatFeePerOrder: num(flatFee, DEFAULT_APP_SETTINGS.flatFeePerOrder),
      model,
    });
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Section title="Your flip rules">
        <Field label="Target net markup (%)" hint="A buy must clear this ROI at the market price. 100 means double your money.">
          <TextInput value={target} onChangeText={setTarget} keyboardType="decimal-pad" style={styles.input} />
        </Field>
        <Field label="Marketplace fee (%)" hint="eBay is about 13.25%. Poshmark 20%. Facebook local 0%.">
          <TextInput value={fee} onChangeText={setFee} keyboardType="decimal-pad" style={styles.input} />
        </Field>
        <Field label="Flat fee per order" hint="eBay charges $0.40 per order.">
          <TextInput value={flatFee} onChangeText={setFlatFee} keyboardType="decimal-pad" style={styles.input} />
        </Field>
        <Field label="Currency">
          <TextInput
            value={currencyCode}
            onChangeText={setCurrencyCode}
            autoCapitalize="characters"
            maxLength={3}
            style={styles.input}
          />
        </Field>
      </Section>

      <Section title="AI model">
        {models ? (
          [{ id: '', provider: '', label: 'Server default' } as ModelOption, ...models].map((m) => (
            <Pressable key={m.id || 'default'} onPress={() => setModel(m.id)} style={styles.option}>
              <View style={[styles.radio, model === m.id && styles.radioOn]} />
              <Text style={text.body}>
                {m.label}
                {m.default ? ' (default)' : ''}
              </Text>
            </Pressable>
          ))
        ) : (
          <>
            <Text style={text.muted}>{modelsError ?? 'Loading models…'}</Text>
            {modelsError ? <Button label="Try again" variant="secondary" onPress={retryModels} /> : null}
          </>
        )}
      </Section>

      <Section title="Server">
        <Field label="AutoComps server URL">
          <TextInput
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />
        </Field>
        <Field label="Access token" hint="Only if your server requires one.">
          <TextInput
            value={accessToken}
            onChangeText={setAccessToken}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={styles.input}
          />
        </Field>
      </Section>

      <Button label="Save" onPress={save} />
    </ScrollView>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.xs, marginBottom: space.sm }}>
      <Text style={text.label}>{label}</Text>
      {children}
      {hint ? <Text style={text.muted}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: 120 },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    fontSize: 16,
    color: colors.text,
  },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border },
  radioOn: { borderColor: colors.brand, backgroundColor: colors.brand },
});
