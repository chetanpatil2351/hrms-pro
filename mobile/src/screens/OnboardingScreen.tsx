import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StitchButton, StitchCard } from '../components/StitchUI';
import { stitchColors, stitchSpacing } from '../theme/stitchTheme';

const SLIDES = [
  {
    title: 'Welcome to HRMS Pro',
    body: 'Manage attendance, leaves, payslips, expenses, and team approvals from one enterprise mobile workspace.',
  },
  {
    title: 'Smart Check-In & Shifts',
    body: 'Track daily attendance, view shift schedules, and submit correction requests seamlessly.',
  },
  {
    title: 'Instant Payslips & Approvals',
    body: 'Download payslips, request salary advances, and approve team requests on the go.',
  },
];

export default function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const current = SLIDES[step];

  return (
    <View style={styles.container}>
      <StitchCard>
        <Text style={styles.step}>
          Step {step + 1} of {SLIDES.length}
        </Text>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.body}>{current.body}</Text>
        <View style={styles.actions}>
          {step < SLIDES.length - 1 ? (
            <StitchButton title="Next" onPress={() => setStep((s) => s + 1)} />
          ) : (
            <StitchButton title="Get Started" onPress={onDone} />
          )}
          <StitchButton title="Skip" variant="secondary" onPress={onDone} />
        </View>
      </StitchCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: stitchSpacing.xl, backgroundColor: stitchColors.bg },
  step: { fontSize: 12, fontWeight: '600', color: stitchColors.primary, marginBottom: stitchSpacing.sm },
  title: { fontSize: 22, fontWeight: '700', color: stitchColors.onSurface, marginBottom: stitchSpacing.sm },
  body: { fontSize: 14, color: stitchColors.onSurfaceVariant, lineHeight: 20, marginBottom: stitchSpacing.xl },
  actions: { gap: stitchSpacing.sm },
});
