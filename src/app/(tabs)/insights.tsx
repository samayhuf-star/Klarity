import { Text, View } from 'react-native';
import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { usePlus } from '@/lib/purchases';
import { useStore } from '@/lib/store';
import { C, Card, Chip, H1, H2, P, Row, Screen } from '@/components/ui';
import { DAY_MS, dayStats, minutesReclaimed } from '@/lib/logic';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Insights() {
  const { state } = useStore();
  const plus = usePlus();
  const [range, setRange] = useState<7 | 30>(7);
  const span = plus ? range : 7;
  const now = Date.now();
  const data = useMemo(() => {
    const days = dayStats(state.events, now, span);
    const cutoff = now - span * DAY_MS;
    const week = state.events.filter((e) => e.t >= cutoff);
    const byApp = new Map<string, number>();
    const byHour = new Array(24).fill(0) as number[];
    for (const e of week) {
      if (e.kind === 'pause') byApp.set(e.app, (byApp.get(e.app) ?? 0) + 1);
      if (e.kind === 'open') byHour[new Date(e.t).getHours()]++;
    }
    const top = [...byApp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const peak = byHour.indexOf(Math.max(...byHour));
    const prevStart = now - 2 * span * DAY_MS;
    const prevOpens = state.events.filter((e) => e.kind === 'open' && e.t >= prevStart && e.t < cutoff).length;
    const curOpens = week.filter((e) => e.kind === 'open').length;
    const trend = prevOpens >= 3 ? Math.round(((curOpens - prevOpens) / prevOpens) * 100) : null;
    return { days, top, trend, peak: byHour[peak] > 0 ? peak : null, skips: days.reduce((a, d) => a + d.skips, 0), opens: days.reduce((a, d) => a + d.opens, 0) };
  }, [state.events, now, span]);

  const max = Math.max(1, ...data.days.map((d) => d.opens + d.skips));
  const nameOf = (id: string) => state.rules.find((r) => r.id === id)?.name ?? id;

  return (
    <Screen>
      <H1>Insights</H1>
      <P dim>Last {span} days. Computed on your phone and never uploaded.</P>
      <Row style={{ marginTop: 8 }}>
        <Chip testID="insights-7" label="7 days" on={span === 7} onPress={() => setRange(7)} />
        <Chip testID="insights-30" label={plus ? '30 days' : '30 days · Pro'} on={span === 30} onPress={() => (plus ? setRange(30) : router.push('/paywall'))} />
      </Row>

      <Row style={{ marginTop: 14 }}>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: C.acc, fontSize: 26, fontWeight: '700' }}>{data.skips}</Text>
          <P dim>times you chose something else</P>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: C.acc, fontSize: 26, fontWeight: '700' }}>~{minutesReclaimed(data.skips, state.avgSessionMin)}m</Text>
          <P dim>kept (estimate at {state.avgSessionMin} min per open)</P>
        </Card>
      </Row>

      <H2>Opens vs skips</H2>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: span > 7 ? 2 : 8 }}>
          {data.days.map((d) => {
            const dow = DOW[new Date(d.key + 'T12:00:00').getDay()];
            const h = (n: number) => Math.max(n > 0 ? 3 : 0, Math.round((n / max) * 120));
            return (
              <View
                key={d.key}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 140 }}
                accessible
                accessibilityLabel={`${d.key}: ${d.opens} opens, ${d.skips} skipped`}
              >
                <View style={{ width: '100%', maxWidth: 22, flexDirection: 'column-reverse' }}>
                  <View style={{ height: h(d.opens), backgroundColor: C.warn, borderRadius: 3 }} />
                  <View style={{ height: d.skips > 0 ? 2 : 0 }} />
                  <View style={{ height: h(d.skips), backgroundColor: C.acc, borderRadius: 3 }} />
                </View>
                {span <= 7 && <Text style={{ color: C.mut, fontSize: 11, marginTop: 4 }}>{dow}</Text>}
              </View>
            );
          })}
        </View>
        {span > 7 && (
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={{ color: C.mut, fontSize: 11 }}>{data.days[0]?.key.slice(5)}</Text>
            <Text style={{ color: C.mut, fontSize: 11 }}>today</Text>
          </Row>
        )}
        <Row style={{ marginTop: 10 }}>
          <Text style={{ color: C.warn }}>■ opened</Text>
          <Text style={{ color: C.acc }}>■ skipped</Text>
        </Row>
      </Card>
      {data.trend !== null && (
        <P dim>
          {data.trend <= 0
            ? `Opens are down ${Math.abs(data.trend)}% compared with the ${span} days before. Nice work.`
            : `Opens are up ${data.trend}% compared with the ${span} days before. A shorter daily limit can help.`}
        </P>
      )}

      <H2>Triggers</H2>
      {data.top.length === 0 ? (
        <P dim>No data yet. Use the pause a few times and patterns will appear here.</P>
      ) : (
        data.top.map(([id, n]) => (
          <Card key={id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: C.fg }}>{nameOf(id)}</Text>
              <Text style={{ color: C.mut }}>{n} pauses</Text>
            </Row>
          </Card>
        ))
      )}
      {data.peak !== null && (
        <P dim>You open apps most around {String(data.peak).padStart(2, '0')}:00. That's a good time for a scheduled block.</P>
      )}
    </Screen>
  );
}
