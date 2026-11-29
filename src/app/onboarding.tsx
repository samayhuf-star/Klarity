import { useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Text, TextInput, View } from 'react-native';
import { DeviceActivitySelectionSheetView } from 'react-native-device-activity';
import { Button, C, Card, Choice, Dots, H1, P, Ring, Screen, Stepper } from '@/components/ui';
import { useStore } from '@/lib/store';
import { FREE_APP_LIMIT } from '@/lib/config';
import { applyPushConsent } from '@/lib/push';
import { setCheckin as scheduleCheckin } from '@/lib/checkin';
import { authState, requestAuth, saveSelection, type AuthState } from '@/lib/screentime';

/** Number of onboarding screens before the paywall (read by the autopilot panel). */
export const ONBOARDING_SCREENS = 10;

const AUTOPILOT = ['Yes', 'Sometimes', 'Not really'];
const GOALS = ['Scroll less', 'Sleep better', 'Focus at work', 'Be present', 'Feel more in control'];
const HURTS = ['Sleep', 'Work', 'Both', 'Not really'];
const PAUSES = [5, 10, 20, 30];
const HARDEST = ['Morning', 'Afternoon', 'Evening', 'Late night'];

type Step = { key: string; title: string; sub?: string; body: ReactNode; ok: boolean; cta?: string };

export default function Onboarding() {
  const { state, update } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.name);
  const [autopilot, setAutopilot] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [auth, setAuth] = useState<AuthState>(authState());
  const [picker, setPicker] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [skippedApps, setSkippedApps] = useState(false);
  const [hurts, setHurts] = useState<string | null>(null);
  const [goal, setGoal] = useState(state.goalOpens || 15);
  const [pause, setPause] = useState(10);
  const [hardest, setHardest] = useState<string | null>(null);
  const [checkin, setCheckin] = useState<boolean | null>(null);

  const nm = name.trim();
  const toggleGoal = (g: string) => setGoals((p) => (p.includes(g) ? p.filter((x) => x !== g) : [...p, g]));

  const connect = async () => {
    const a = auth === 'approved' ? auth : await requestAuth();
    setAuth(a);
    if (a === 'approved') setPicker(true);
  };

  const finish = () => {
    update((s) => ({
      ...s,
      onboarded: true,
      firstUse: Date.now(),
      name: nm,
      autopilot,
      goals,
      hurts,
      goalOpens: goal,
      pauseSec: pause,
      hardest,
      reminders: !!checkin,
      pushTips: !!checkin,
      selectionCount: count,
    }));
    applyPushConsent(!!checkin);
    if (checkin) scheduleCheckin(true).catch(() => {});
    // Paywall comes immediately after onboarding (checklist step 47). Shields are applied after it.
    router.replace({ pathname: '/paywall', params: { from: 'onboarding' } });
  };

  const steps: Step[] = [
    {
      key: 'name',
      title: 'A calm pause before the apps you open on autopilot.',
      body: (
        <>
          <View style={{ alignItems: 'center', marginVertical: 18 }}>
            <Ring size={132} value="Klarity" />
          </View>
          <P dim style={{ marginBottom: 8 }}>What should we call you?</P>
          <TextInput
            testID="onboarding-name"
            value={name}
            onChangeText={(t) => setName(t.slice(0, 24))}
            placeholder="Your first name"
            placeholderTextColor={C.mut}
            autoCapitalize="words"
            returnKeyType="done"
            style={{ backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 18, color: C.fg, fontSize: 18, paddingHorizontal: 18, paddingVertical: 16 }}
          />
        </>
      ),
      ok: nm.length >= 2 && nm.length <= 24,
      cta: 'Continue',
    },
    {
      key: 'autopilot',
      title: 'Do you often open apps without really meaning to?',
      body: AUTOPILOT.map((a) => <Choice key={a} testID={`ob-autopilot-${a}`} label={a} on={autopilot === a} onPress={() => setAutopilot(a)} />),
      ok: !!autopilot,
    },
    {
      key: 'goals',
      title: 'What do you want more of?',
      sub: 'Pick all that fit.',
      body: GOALS.map((g) => <Choice key={g} testID={`ob-goal-${g}`} label={g} on={goals.includes(g)} onPress={() => toggleGoal(g)} />),
      ok: goals.length > 0,
    },
    {
      key: 'apps',
      title: 'Which apps pull you in?',
      sub: 'Klarity uses Apple Screen Time to add a pause before them. Your choices stay on this iPhone and Klarity never sees what you do inside them.',
      body: (
        <>
          {auth === 'unavailable' ? (
            <Card>
              <P dim>Screen Time access is available on iPhone with iOS 16 or later. You can add apps later from the Apps tab.</P>
            </Card>
          ) : (
            <>
              <Card>
                <Text style={{ color: C.fg, fontSize: 17, fontWeight: '600' }}>
                  {count > 0 ? `${count} selected` : auth === 'approved' ? 'Screen Time access is on' : 'Step 1: allow Screen Time access'}
                </Text>
                {auth === 'denied' && (
                  <P style={{ color: C.warn, marginTop: 6 }}>
                    Without Screen Time access Klarity can't start a pause. Tap below to try again, or allow it in Settings › Screen Time.
                  </P>
                )}
                {count > FREE_APP_LIMIT && (
                  <P dim style={{ marginTop: 6 }}>The free plan covers {FREE_APP_LIMIT} apps. Pro unlocks all of them.</P>
                )}
              </Card>
              <Button
                testID="ob-apps-connect"
                label={auth === 'approved' ? (count > 0 ? 'Change apps' : 'Choose apps') : 'Allow Screen Time access'}
                kind={count > 0 ? 'ghost' : 'primary'}
                onPress={connect}
              />
              {picker && (
                <DeviceActivitySelectionSheetView
                  style={{ width: 1, height: 1, position: 'absolute' }}
                  familyActivitySelection={token}
                  headerText="Choose the apps that pull you in"
                  onDismissRequest={() => setPicker(false)}
                  onSelectionChange={(e) => {
                    const t = e.nativeEvent.familyActivitySelection;
                    setToken(t);
                    setCount(saveSelection(t));
                  }}
                />
              )}
            </>
          )}
          {count === 0 && (
            <Text
              testID="ob-apps-skip"
              accessibilityRole="button"
              onPress={() => {
                setSkippedApps(true);
                setStep((s) => s + 1);
              }}
              style={{ color: C.mut, textAlign: 'center', marginTop: 16, fontSize: 15 }}
            >
              I'll choose apps later
            </Text>
          )}
        </>
      ),
      ok: count > 0 || auth === 'unavailable' || skippedApps,
    },
    {
      key: 'hurts',
      title: 'Do these get in the way of your sleep or your work?',
      body: HURTS.map((h) => <Choice key={h} testID={`ob-hurts-${h}`} label={h} on={hurts === h} onPress={() => setHurts(h)} />),
      ok: !!hurts,
    },
    {
      key: 'goal',
      title: 'How many opens feels right for a day?',
      sub: 'Across all the apps you chose. You can change it anytime.',
      body: (
        <Card>
          <Stepper label="Opens per day" value={goal} min={3} max={60} onChange={setGoal} />
        </Card>
      ),
      ok: true,
    },
    {
      key: 'pause',
      title: 'How long should the first pause be?',
      sub: 'It can grow with each extra open.',
      body: PAUSES.map((p) => <Choice key={p} testID={`ob-pause-${p}`} label={`${p} seconds`} on={pause === p} onPress={() => setPause(p)} />),
      ok: true,
    },
    {
      key: 'hardest',
      title: 'When do you slip most?',
      sub: 'We will suggest a focus window around it.',
      body: HARDEST.map((h) => <Choice key={h} testID={`ob-hardest-${h}`} label={h} on={hardest === h} onPress={() => setHardest(h)} />),
      ok: !!hardest,
    },
    {
      key: 'checkin',
      title: 'Want a gentle check-in at 8:00 pm?',
      sub: 'One short note about your day. Off unless you say yes. Change it anytime in Settings.',
      body: (
        <>
          <Choice testID="onboarding-tips-on" label="Yes, remind me" on={checkin === true} onPress={() => setCheckin(true)} />
          <Choice testID="onboarding-tips-off" label="No thanks" on={checkin === false} onPress={() => setCheckin(false)} />
        </>
      ),
      ok: checkin !== null,
    },
    {
      key: 'summary',
      title: `You're set, ${nm || 'friend'}.`,
      body: (
        <Card>
          {[
            ['Goals', goals.join(', ') || '—'],
            ['Apps', count > 0 ? `${count} selected` : 'Add later'],
            ['Daily cap', `${goal} opens`],
            ['First pause', `${pause} seconds`],
            ['Check-in', checkin ? '8:00 pm' : 'Off'],
          ].map(([k, v]) => (
            <View
              key={k}
              style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomColor: C.line, borderBottomWidth: k === 'Check-in' ? 0 : 1 }}
            >
              <Text style={{ color: C.mut, fontSize: 15 }}>{k}</Text>
              <Text style={{ color: C.fg, fontSize: 15, flexShrink: 1, textAlign: 'right', marginLeft: 12 }}>{v}</Text>
            </View>
          ))}
        </Card>
      ),
      ok: true,
      cta: 'Continue',
    },
  ];

  const cur = steps[step];
  const last = step === steps.length - 1;
  const next = () => (last ? finish() : setStep((s) => s + 1));

  return (
    <Screen>
      <View testID={`onboarding-step-${step + 1}`} />
      <Dots n={steps.length} at={step} />
      <H1>{cur.title}</H1>
      {!!cur.sub && <P dim style={{ marginBottom: 14 }}>{cur.sub}</P>}
      <View style={{ marginTop: 10, marginBottom: 20 }}>{cur.body}</View>
      <Button testID="onboarding-continue" label={cur.cta ?? 'Next'} disabled={!cur.ok} onPress={next} />
      {step > 0 && (
        <>
          <View style={{ height: 10 }} />
          <Button testID="onboarding-back" label="Back" kind="ghost" onPress={() => setStep((s) => s - 1)} />
        </>
      )}
    </Screen>
  );
}
