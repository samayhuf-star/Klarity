import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { DeviceActivitySelectionSheetView } from 'react-native-device-activity';
import { useStore } from '@/lib/store';
import { Button, C, Card, Chip, H1, H2, P, Row, Screen, Stepper } from '@/components/ui';
import { FREE_APP_LIMIT } from '@/lib/config';
import { usePlus } from '@/lib/purchases';
import { SELECTION_ID, applyShield, authState, requestAuth, saveSelection, selectionCount, setDailyCap } from '@/lib/screentime';
import * as DA from 'react-native-device-activity';

const openPaywall = () => router.push('/paywall');

function storedToken(): string | null {
  try {
    return DA.getFamilyActivitySelectionId(SELECTION_ID) ?? null;
  } catch {
    return null;
  }
}

export default function Apps() {
  const { state, update, locked } = useStore();
  const plus = usePlus();
  const [auth, setAuth] = useState(authState());
  const [picker, setPicker] = useState(false);
  const [token, setToken] = useState<string | null>(() => storedToken());
  const [tooMany, setTooMany] = useState(false);
  const over = tooMany || (!plus && state.selectionCount > FREE_APP_LIMIT);

  const choose = async () => {
    const a = auth === 'approved' ? auth : await requestAuth();
    setAuth(a);
    if (a === 'approved') setPicker(true);
  };

  const setStrict = (v: boolean) => {
    if (v && !plus) return openPaywall();
    update((s) => ({ ...s, strict: v }));
    applyShield({ strict: v, name: state.name });
  };

  const CAPS: (number | null)[] = [null, 30, 60, 90, 120];
  const setCap = (m: number | null) => {
    if (m && !plus) return openPaywall();
    update((s) => ({ ...s, dailyCapMin: m }));
    setDailyCap(m);
  };

  return (
    <Screen>
      <H1>Apps</H1>
      <P dim>Choose the apps that get a pause. Apple Screen Time keeps the list on this iPhone.</P>
      {locked && (
        <Card style={{ borderColor: C.warn, marginTop: 10 }}>
          <Text style={{ color: C.warn }}>Settings are locked. Rules can't be changed until the lock ends.</Text>
        </Card>
      )}

      <H2>Paused apps</H2>
      {auth === 'unavailable' ? (
        <Card>
          <P dim>Screen Time access needs an iPhone with iOS 16 or later.</P>
        </Card>
      ) : (
        <Card>
          <Text style={{ color: C.fg, fontSize: 17, fontWeight: '600' }}>
            {auth !== 'approved' ? 'Screen Time access is off' : state.selectionCount > 0 ? `${state.selectionCount} selected` : 'Nothing selected yet'}
          </Text>
          {over && (
            <P style={{ color: C.warn, marginTop: 6 }}>
              The free plan covers {FREE_APP_LIMIT} apps. Remove some, or unlock all of them with Klarity Pro.
            </P>
          )}
          <View style={{ height: 10 }} />
          <Button testID="apps-choose" label={auth === 'approved' ? 'Choose apps' : 'Allow Screen Time access'} disabled={locked} onPress={choose} />
          {over && (
            <>
              <View style={{ height: 8 }} />
              <Button label="Unlock with Klarity Pro" kind="ghost" onPress={openPaywall} />
            </>
          )}
          {picker && (
            <DeviceActivitySelectionSheetView
              style={{ width: 1, height: 1, position: 'absolute' }}
              familyActivitySelection={token}
              headerText="Choose the apps that pull you in"
              onDismissRequest={() => {
                setPicker(false);
                applyShield({ strict: state.strict, name: state.name });
                if (state.dailyCapMin) setDailyCap(state.dailyCapMin); // re-arm the cap on the new selection
              }}
              onSelectionChange={(e) => {
                const t = e.nativeEvent.familyActivitySelection;
                // Free plan: keep the last selection that fits in FREE_APP_LIMIT.
                if (!plus && selectionCount(t) > FREE_APP_LIMIT) return setTooMany(true);
                setTooMany(false);
                setToken(t);
                const n = saveSelection(t);
                update((s) => ({ ...s, selectionCount: n }));
              }}
            />
          )}
        </Card>
      )}

      <H2>The pause</H2>
      <Card>
        <Stepper
          label="First pause"
          value={state.pauseSec}
          min={5}
          max={60}
          step={5}
          disabled={locked}
          fmt={(v) => `${v}s`}
          onChange={(v) => update((s) => ({ ...s, pauseSec: v }))}
        />
        <Stepper label="Daily opens goal" value={state.goalOpens} min={3} max={60} disabled={locked} onChange={(v) => update((s) => ({ ...s, goalOpens: v }))} />
      </Card>

      <H2>Strict mode</H2>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.fg, fontSize: 16, fontWeight: '600' }}>No way through</Text>
            <P dim>The shield has no "open anyway" button while Strict is on. {plus ? '' : 'Part of Klarity Pro.'}</P>
          </View>
          <Pressable
            testID="apps-strict"
            accessibilityRole="switch"
            accessibilityState={{ checked: state.strict, disabled: locked }}
            accessibilityLabel="Strict mode"
            disabled={locked}
            onPress={() => setStrict(!state.strict)}
            style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: state.strict ? C.acc : C.line, padding: 3, justifyContent: 'center' }}
          >
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.fg, alignSelf: state.strict ? 'flex-end' : 'flex-start' }} />
          </Pressable>
        </Row>
      </Card>

      <H2>Daily limit</H2>
      <Card>
        <P dim>After this much total time in your chosen apps, the shield stays up until midnight. {plus ? '' : 'Part of Klarity Pro.'}</P>
        <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {CAPS.map((m) => (
            <Chip
              key={String(m)}
              testID={`apps-cap-${m ?? 'off'}`}
              label={m ? `${m} min` : 'Off'}
              on={(state.dailyCapMin ?? null) === m}
              disabled={locked}
              onPress={() => setCap(m)}
            />
          ))}
        </Row>
      </Card>
    </Screen>
  );
}
