import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Bullets, Button, Card, Row, Section, text } from '@/components/ui';
import { useComp } from '@/lib/db';
import { priceText } from '@/lib/format';
import { loadLearnMore } from '@/lib/runner';
import { colors, space } from '@/lib/theme';

export default function LearnMoreScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const comp = useComp(id);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    loadLearnMore(id).catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, [id]);

  const retry = () => {
    setError(null);
    load();
  };

  const needsLoad = !!comp?.result && !comp.learnMore;
  useEffect(() => {
    if (needsLoad) load();
  }, [needsLoad, load]);

  if (!comp?.result) {
    return (
      <View style={styles.center}>
        <Text style={text.muted}>Run the autocomp first.</Text>
      </View>
    );
  }

  const lm = comp.learnMore?.response;
  const cur = comp.item.currencyCode;
  const name = comp.result.response.identification.name || comp.item.title;

  if (!lm) {
    return (
      <View style={[styles.center, { padding: space.xl, gap: space.md }]}>
        {error ? (
          <>
            <Text style={[text.body, { textAlign: 'center' }]}>{error}</Text>
            <Button label="Try again" icon="retry" onPress={retry} />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.brand} />
            <Text style={text.title}>Digging deeper…</Text>
            <Text style={[text.muted, { textAlign: 'center' }]}>
              Researching what drives the price of {name}, how to spot it, and what else to hunt for.
            </Text>
          </>
        )}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card>
        <Text style={text.title}>{name}</Text>
        <Text style={text.body}>{lm.summary}</Text>
      </Card>

      {lm.priceDrivers.length ? (
        <Section title="What sets the price">
          {lm.priceDrivers.map((d, i) => (
            <View key={i} style={styles.item}>
              <Text style={styles.itemTitle}>{d.factor}</Text>
              <Text style={text.body}>{d.impact}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {lm.howToIdentify.length ? (
        <Section title="How to spot it">
          <Bullets items={lm.howToIdentify} />
        </Section>
      ) : null}

      {lm.conditionGuide.length ? (
        <Section title="Condition guide">
          {lm.conditionGuide.map((c, i) => (
            <View key={i} style={styles.item}>
              <Row label={c.condition} value={priceText(c.price, cur)} strong />
              <Text style={text.muted}>{c.whatItMeans}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {lm.fakesAndPitfalls.length ? (
        <Section title="Fakes and traps" icon="warning">
          <Bullets items={lm.fakesAndPitfalls} />
        </Section>
      ) : null}

      {lm.similarItems.length ? (
        <Section title="Similar items">
          {lm.similarItems.map((s, i) => (
            <View key={i} style={styles.item}>
              <Row label={s.name} value={priceText(s.typicalPrice, cur)} strong />
              <Text style={text.muted}>{s.whyItMatters}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {lm.profitableFinds.length ? (
        <Section title="Other profitable finds to hunt for" icon="idea">
          {lm.profitableFinds.map((p, i) => (
            <View key={i} style={styles.item}>
              <View style={styles.findHeader}>
                <Text style={[styles.itemTitle, { flex: 1 }]}>{p.name}</Text>
                {p.typicalProfit ? (
                  <Text style={styles.profit}>+{priceText(p.typicalProfit, cur)}</Text>
                ) : null}
              </View>
              <Text style={text.body}>{p.whatToLookFor}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {lm.whereToSell.length ? (
        <Section title="Where to sell">
          {lm.whereToSell.map((w, i) => (
            <View key={i} style={styles.item}>
              <Text style={styles.itemTitle}>{w.platform}</Text>
              <Text style={text.muted}>{w.why}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {lm.listingTips.length ? (
        <Section title="Listing tips">
          <Bullets items={lm.listingTips} />
        </Section>
      ) : null}

      {comp.learnMore!.sources.length ? (
        <Section title="Sources">
          {comp.learnMore!.sources.map((s) => (
            <Pressable key={s.url} onPress={() => WebBrowser.openBrowserAsync(s.url)}>
              <Text style={[text.body, { color: colors.brand }]} numberOfLines={1}>
                {s.title}
              </Text>
            </Pressable>
          ))}
        </Section>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: 120 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  item: {
    gap: 2,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  itemTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  findHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  profit: { fontSize: 15, fontWeight: '700', color: colors.brand },
});
