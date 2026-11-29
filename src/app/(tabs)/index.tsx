import { Redirect, router } from 'expo-router';
import { Text, View } from 'react-native';
import { useMemo, useState } from 'react';
import { useStore } from '@/lib/store';
import { Button, C, Card, H1, H2, P, Ring, Row, Screen } from '@/components/ui';
import { applyShield, authState, requestAuth } from '@/lib/screentime';
import { computeStreak, decide, fmtDelay, minutesReclaimed, opensToday } from '@/lib/logic';

export default function Today() {
  const { state, ready } = useStore();
  const [auth, setAuth] = useState(authState());
  const now = Date.now();
  const total = opensToday(state.events, null, now);
  const streak = useMemo(
    () => computeStreak(state.events, state.goalOpens, state.firstUse, now),
    [state.events, state.goalOpens, state.firstUse, now],
  );
  const skipsToday = state.events.filter((e) => e.kind === 'skip' && new Date(e.t).toDateString() === new Date(now).toDateString()).length;

  if (!ready) return null;
  if (!state.onboarded) return <Redirect href="/onboarding" />;

  const needsAuth = auth === 'notDetermined' || auth === 'denied';
  const hour = new Date(now).getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const allow = async () => {
    const a = await requestAuth();
    setAuth(a);
    if (a === 'approved') applyShield({ strict: state.strict, name: state.name });
  };

  return (
    <Screen>
      <View testID="home-screen" />
      <H1>{state.name ? `${hello}, ${state.name}` : hello}</H1>
      <P dim>Pause first. Then choose.</P>

      <Card style={{ marginTop: 14, alignItems: 'center' }}>
        <View accessibilityLabel={`${total} of ${state.goalOpens} opens today`}>
          <Ring value={`${total}/${state.goalOpens}`} label="opens today" warn={total > state.goalOpens} />
        </View>
        <View style={{ height: 10 }} />
        <P dim style={{ textAlign: 'center' }}>
          {skipsToday} skipped · about {minutesReclaimed(skipsToday, state.avgSessionMin)} min kept today (estimate)
        </P>
      </Card>

      <Card>
        <Text style={{ color: C.fg, fontSize: 17, fontWeight: '600' }}>
          {streak.streak}-day streak
        </Text>
        <P dim>
          A day counts when you stay at or under {state.goalOpens} opens. One slip per week is forgiven, so a bad day doesn't erase your progress.
        </P>
      </Card>

      {needsAuth && (
        <Card style={{ borderColor: C.warn }}>
          <Text style={{ color: C.warn, fontSize: 16, fontWeight: '600' }}>Turn on Screen Time access</Text>
          <P dim>Klarity needs it to add a pause before the apps you chose.</P>
          <View style={{ height: 10 }} />
          <Button testID="today-allow" label="Allow access" onPress={allow} />
        </Card>
      )}

      {auth === 'approved' && (
        <Card>
          <Text style={{ color: C.fg, fontSize: 17, fontWeight: '600' }}>
            {state.selectionCount > 0 ? `Pausing ${state.selectionCount} ${state.selectionCount === 1 ? 'app' : 'apps'}` : 'No apps chosen yet'}
          </Text>
          <P dim>{state.selectionCount > 0 ? `First pause ${state.pauseSec}s, a little longer with each extra open.` : 'Choose the apps that pull you in.'}</P>
          <View style={{ height: 10 }} />
          <Button label={state.selectionCount > 0 ? 'Manage apps' : 'Choose apps'} kind={state.selectionCount > 0 ? 'ghost' : 'primary'} onPress={() => router.push('/apps')} />
        </Card>
      )}

      {state.rules.length > 0 && <H2>Open mindfully</H2>}
      {state.rules.map((r) => {
        const n = opensToday(state.events, r.id, now);
        const d = decide(r, n, now);
        return (
          <Card key={r.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: C.fg, fontSize: 17, fontWeight: '600' }}>{r.name}</Text>
              <Text style={{ color: C.mut }}>
                {n}
                {r.dailyOpens > 0 ? ` / ${r.dailyOpens}` : ''} opens
              </Text>
            </Row>
            <P dim>
              {d.blocked ? 'Blocked right now' : `Next wait: ${fmtDelay(d.delay)}`}
              {d.overLimit && !d.blocked ? ' · over your limit' : ''}
            </P>
            <View style={{ height: 10 }} />
            <Button
              label={d.blocked ? `${r.name} is blocked` : `Open ${r.name}`}
              kind={d.blocked ? 'ghost' : 'primary'}
              onPress={() => router.push({ pathname: '/pause/[id]', params: { id: r.id, src: 'app' } })}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
