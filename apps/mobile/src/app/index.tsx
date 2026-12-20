import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MediaThumb } from '@/components/media-thumb';
import { Pill, text } from '@/components/ui';
import { useComps, type CompRecord } from '@/lib/db';
import { money, relativeTime } from '@/lib/format';
import { colors, radius, riskStyle, space, verdictLabel } from '@/lib/theme';

export default function HistoryScreen() {
  const comps = useComps();
  return (
    <FlatList
      data={comps}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => <CompRow comp={item} />}
      contentContainerStyle={[styles.list, comps.length === 0 && { flex: 1 }]}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      ListEmptyComponent={<EmptyState />}
    />
  );
}

function CompRow({ comp }: { comp: CompRecord }) {
  const r = comp.result;
  const title = r?.response.identification.name || comp.item.title || 'Unidentified item';
  const currency = comp.item.currencyCode;
  const paid = r?.pricing ? r.pricing.askingPrice : comp.item.askingPrice;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/comp/[id]', params: { id: comp.id } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}>
      <MediaThumb media={comp.media.find((m) => m.kind === 'image') ?? comp.media[0]} size={64} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={text.muted}>
          {paid === null ? (comp.status === 'running' ? 'Reading price tag…' : 'No price') : `${r?.pricing?.source === 'price_tag' ? 'Tag' : 'Paid'} ${money(paid, currency)}`}
          {r?.math.marketAverage ? ` · Sells ~${money(r.math.marketAverage.salePrice, currency)}` : ''}
          {' · '}
          {relativeTime(comp.createdAt)}
        </Text>
        <View style={styles.badges}>
          {comp.status === 'running' ? (
            <View style={styles.running}>
              <ActivityIndicator size="small" color={colors.brand} />
              <Text style={[text.muted, { color: colors.brand }]}>Running autocomp…</Text>
            </View>
          ) : comp.status === 'error' ? (
            <Pill label="Failed" color={colors.danger} bg={colors.dangerSoft} />
          ) : r ? (
            <>
              <Pill {...verdictLabel(r)} />
              <Pill {...riskStyle[r.assessment.riskLevel]} />
              {r.math.marketAverage && r.pricing?.source !== 'none' ? (
                <Text style={[styles.profit, { color: r.math.marketAverage.netProfit >= 0 ? colors.brand : colors.danger }]}>
                  {r.math.marketAverage.netProfit >= 0 ? '+' : ''}
                  {money(r.math.marketAverage.netProfit, currency)}
                </Text>
              ) : null}
            </>
          ) : null}
        </View>
      </View>
      <Icon name="chevron" size={18} color={colors.muted} />
    </Pressable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Text style={text.title}>Is it worth flipping?</Text>
      <Text style={[text.body, { textAlign: 'center', color: colors.muted }]}>
        Tap the + button, snap a few photos and enter the price. AutoComps identifies the item, pulls sold comps and tells
        you if it&apos;s a buy, what it sells for and how risky it is.
      </Text>
      <Text style={[text.muted, { marginTop: space.md }]}>Your past autocomps show up here.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: 120 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowBody: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  badges: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  running: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  profit: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl },
});
