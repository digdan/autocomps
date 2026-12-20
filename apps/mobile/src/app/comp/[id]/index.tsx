import type { CompResult, TierProfit } from '@autocomps/core';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MediaThumb } from '@/components/media-thumb';
import { Bullets, Button, Card, Pill, Row, Section, text } from '@/components/ui';
import { useComp, type CompRecord } from '@/lib/db';
import { money, priceText } from '@/lib/format';
import { removeComp, retryComp } from '@/lib/runner';
import { colors, radius, riskStyle, space, verdictLabel } from '@/lib/theme';

export default function CompScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const comp = useComp(id);

  if (!comp) {
    return (
      <View style={styles.center}>
        <Text style={text.muted}>This autocomp was deleted.</Text>
      </View>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Delete this autocomp?', 'Its photos and results will be removed from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          removeComp(comp.id);
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{ title: comp.result?.response.identification.name || comp.item.title || 'Autocomp' }}
      />
      <MediaStrip comp={comp} />
      {comp.status === 'running' ? <Running /> : null}
      {comp.status === 'error' ? (
        <Card style={{ borderColor: colors.danger }}>
          <View style={styles.inline}>
            <Icon name="warning" color={colors.danger} />
            <Text style={[text.body, { flex: 1 }]}>{comp.error}</Text>
          </View>
          <Button label="Retry" icon="retry" onPress={() => retryComp(comp.id)} />
        </Card>
      ) : null}
      {comp.result ? <Results comp={comp} result={comp.result} /> : null}
      <Button label="Delete autocomp" icon="trash" variant="danger" onPress={confirmDelete} />
    </ScrollView>
  );
}

function MediaStrip({ comp }: { comp: CompRecord }) {
  if (!comp.media.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
      {comp.media.map((m) => (
        <MediaThumb key={m.uri} media={m} size={comp.media.length === 1 ? 160 : 110} />
      ))}
    </ScrollView>
  );
}

function Running() {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <ActivityIndicator size="large" color={colors.brand} />
      <Text style={text.title}>Running autocomp…</Text>
      <Text style={[text.muted, { textAlign: 'center' }]}>
        Identifying the item and pulling recent sold comps. This usually takes 20 to 60 seconds. You can leave this screen;
        it keeps going and shows up in your list.
      </Text>
    </Card>
  );
}

function Results({ comp, result }: { comp: CompRecord; result: CompResult }) {
  const { response: r, math, assessment: a } = result;
  const cur = comp.item.currencyCode;
  const v = verdictLabel(result);
  const pricing = result.pricing;
  const idLine = [r.identification.brand, r.identification.model, r.identification.variant, r.identification.era]
    .filter(Boolean)
    .join(' · ');
  const issues = [...r.flaws, ...r.missingAccessories.map((m) => `Missing: ${m}`)];

  return (
    <>
      <Card style={{ backgroundColor: v.bg, borderColor: v.color }}>
        <Text style={[styles.verdict, { color: v.color }]}>{v.label}</Text>
        <Text style={styles.headline}>{a.headline}</Text>
        <View style={styles.inline}>
          <Pill {...riskStyle[a.riskLevel]} />
          <Pill label={`${Math.round(r.confidence * 100)}% confident`} color={colors.muted} bg={colors.card} />
          {r.estimatedDaysToSell ? (
            <Pill label={`~${r.estimatedDaysToSell} days to sell`} color={colors.muted} bg={colors.card} />
          ) : null}
        </View>
        <Bullets items={a.reasons} />
      </Card>

      <Section title="The numbers">
        <View style={styles.tiers}>
          <Tier showProfit={pricing?.source !== 'none'} label="Quick sale" tier={math.quickSale} currency={cur} />
          <Tier showProfit={pricing?.source !== 'none'} label="Market" tier={math.marketAverage} currency={cur} highlight />
          <Tier showProfit={pricing?.source !== 'none'} label="Top dollar" tier={math.topDollar} currency={cur} />
        </View>
        {pricing?.source === 'none' ? (
          <Row label="Your cost" value="No price entered" />
        ) : (
          <Row
            label={pricing?.source === 'price_tag' ? `Your cost (from tag${pricing.tagText ? `: ${pricing.tagText}` : ''})` : 'Your cost'}
            value={money(math.totalCost, cur)}
          />
        )}
        {math.marketAverage ? (
          <>
            <Row label="Fees at market price" value={money(math.marketAverage.fees, cur)} />
            <Row label="Shipping to buyer" value={money(math.marketAverage.shipping, cur)} />
          </>
        ) : null}
        <Row label="Break-even sale price" value={money(math.breakEvenSalePrice, cur)} />
        {math.maxBuyPrice !== null ? <Row label="Max offer to hit your target" value={money(math.maxBuyPrice, cur)} strong /> : null}
      </Section>

      <Button label="Learn more about this item" icon="idea" onPress={() => router.push({ pathname: '/comp/[id]/learn', params: { id: comp.id } })} />

      <Section title="What it is">
        <Text style={[text.body, { fontWeight: '700' }]}>{r.identification.name || 'Not identified'}</Text>
        {idLine ? <Text style={text.muted}>{idLine}</Text> : null}
        {r.identification.category ? <Text style={text.muted}>{r.identification.category}</Text> : null}
        {r.conditionAssessment ? <Text style={text.body}>{r.conditionAssessment}</Text> : null}
        {issues.length ? (
          <>
            <Text style={[text.label, { marginTop: space.sm }]}>Flaws and missing parts</Text>
            <Bullets items={issues} />
          </>
        ) : null}
      </Section>

      {r.questionsForSeller.length || r.riskFactors.length ? (
        <Section title="Before you buy" icon="question">
          {r.questionsForSeller.length ? <Bullets items={r.questionsForSeller} /> : null}
          {r.riskFactors.length ? (
            <>
              <Text style={[text.label, { marginTop: space.sm }]}>Risks</Text>
              <Bullets items={r.riskFactors} />
            </>
          ) : null}
        </Section>
      ) : null}

      {r.conditionPricing.length ? (
        <Section title="Price by condition">
          {r.conditionPricing.map((c, i) => (
            <Row key={i} label={c.condition} value={priceText(c.price, cur)} />
          ))}
        </Section>
      ) : null}

      <Section title={`Sold comps (${r.soldComps.length})`}>
        {r.soldComps.length === 0 ? <Text style={text.muted}>No sold listings found for this exact item.</Text> : null}
        {r.soldComps.map((c, i) => (
          <Pressable
            key={i}
            disabled={!c.url}
            onPress={() => WebBrowser.openBrowserAsync(c.url)}
            style={({ pressed }) => [styles.comp, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={text.body} numberOfLines={2}>
                {c.title}
              </Text>
              <Text style={text.muted}>{[c.source, c.condition, c.soldDate].filter(Boolean).join(' · ')}</Text>
            </View>
            <Text style={styles.compPrice}>{priceText(c.price, cur)}</Text>
            {c.url ? <Icon name="external" size={16} color={colors.muted} /> : null}
          </Pressable>
        ))}
      </Section>

      <Analysis text={r.analysis} />

      {result.sources.length ? (
        <Section title="Sources">
          {result.sources.map((s) => (
            <Pressable key={s.url} onPress={() => WebBrowser.openBrowserAsync(s.url)}>
              <Text style={[text.body, { color: colors.brand }]} numberOfLines={1}>
                {s.title}
              </Text>
            </Pressable>
          ))}
        </Section>
      ) : null}

      <Text style={[text.muted, { textAlign: 'center' }]}>
        Comped with {result.model}. Prices are estimates from recent sales, not a guarantee.
      </Text>
    </>
  );
}

function Tier({
  label,
  tier,
  currency,
  highlight,
  showProfit,
}: {
  label: string;
  tier: TierProfit | null;
  currency: string;
  highlight?: boolean;
  showProfit: boolean;
}) {
  const profit = showProfit ? (tier?.netProfit ?? null) : null;
  return (
    <View style={[styles.tier, highlight && styles.tierHighlight]}>
      <Text style={styles.tierLabel}>{label}</Text>
      <Text style={styles.tierPrice}>{money(tier?.salePrice, currency)}</Text>
      <Text style={[styles.tierProfit, { color: profit === null ? colors.muted : profit >= 0 ? colors.brand : colors.danger }]}>
        {profit === null ? '—' : `${profit >= 0 ? '+' : ''}${money(profit, currency)}`}
      </Text>
      {showProfit && tier?.roiPercent !== null && tier?.roiPercent !== undefined ? (
        <Text style={text.muted}>{Math.round(tier.roiPercent)}% ROI</Text>
      ) : null}
    </View>
  );
}

function Analysis({ text: body }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (!body) return null;
  return (
    <Card>
      <Pressable onPress={() => setOpen((o) => !o)} style={styles.inline}>
        <Text style={[styles.sectionTitle, { flex: 1 }]}>Full analysis</Text>
        <Text style={{ color: colors.brand, fontWeight: '600' }}>{open ? 'Hide' : 'Show'}</Text>
      </Pressable>
      {open ? <Text style={text.body}>{body}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: 120 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  verdict: { fontSize: 34, fontWeight: '900', letterSpacing: 1 },
  headline: { fontSize: 17, lineHeight: 23, fontWeight: '600', color: colors.text },
  tiers: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  tier: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    gap: 2,
  },
  tierHighlight: { backgroundColor: colors.brandSoft },
  tierLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  tierPrice: { fontSize: 20, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  tierProfit: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  comp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  compPrice: { fontSize: 15, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
});
