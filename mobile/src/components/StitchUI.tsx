import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';

export function StitchCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function StitchBadge({
  label,
  variant = 'neutral',
}: {
  label: string;
  variant?: 'indigo' | 'success' | 'warning' | 'error' | 'neutral';
}) {
  const bgMap = {
    indigo: stitchColors.primaryContainer,
    success: stitchColors.successContainer,
    warning: stitchColors.warningContainer,
    error: stitchColors.errorContainer,
    neutral: stitchColors.surfaceDim,
  };
  const textMap = {
    indigo: stitchColors.onPrimaryContainer,
    success: stitchColors.onSuccessContainer,
    warning: stitchColors.onWarningContainer,
    error: stitchColors.onErrorContainer,
    neutral: stitchColors.onSurfaceVariant,
  };
  return (
    <View style={[styles.badge, { backgroundColor: bgMap[variant] }]}>
      <Text style={[styles.badgeText, { color: textMap[variant] }]}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  const normalized = (status || 'UNKNOWN').toUpperCase();
  let variant: 'indigo' | 'success' | 'warning' | 'error' | 'neutral' = 'neutral';
  if (
    ['APPROVED', 'ACTIVE', 'PRESENT', 'PAID', 'COMPLETED', 'RESOLVED', 'CLOSED', 'DISBURSED'].includes(
      normalized,
    )
  ) {
    variant = 'success';
  } else if (
    ['PENDING', 'SUBMITTED', 'IN_PROGRESS', 'OPEN', 'HALF_DAY', 'LATE', 'PROCESSING'].includes(
      normalized,
    )
  ) {
    variant = 'warning';
  } else if (['REJECTED', 'ABSENT', 'INACTIVE', 'CANCELLED', 'FAILED', 'OVERDUE'].includes(normalized)) {
    variant = 'error';
  } else if (['ON_LEAVE', 'WFH', 'ASSIGNED'].includes(normalized)) {
    variant = 'indigo';
  }
  return <StitchBadge label={normalized.replace(/_/g, ' ')} variant={variant} />;
}

export function StitchButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}) {
  const bg =
    variant === 'primary'
      ? stitchColors.primary
      : variant === 'danger'
        ? stitchColors.error
        : stitchColors.surface;
  const color = variant === 'secondary' ? stitchColors.onSurface : stitchColors.onPrimary;
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={[
        styles.button,
        { backgroundColor: bg },
        variant === 'secondary' && styles.buttonSecondary,
        isDisabled && { opacity: 0.55 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <Text style={[styles.buttonText, { color }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
}) {
  return (
    <View style={styles.headerRow}>
      <View style={styles.headerTextWrap}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
      </View>
      {rightAction ? <View style={styles.headerRight}>{rightAction}</View> : null}
    </View>
  );
}

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={stitchColors.primary} />
      <Text style={styles.centerMessage}>{message}</Text>
    </View>
  );
}

export function SkeletonCard() {
  return (
    <StitchCard>
      <View style={[styles.skeletonLine, { width: '55%', height: 16, marginBottom: 10 }]} />
      <View style={[styles.skeletonLine, { width: '85%', height: 12, marginBottom: 8 }]} />
      <View style={[styles.skeletonLine, { width: '40%', height: 12 }]} />
    </StitchCard>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <StitchCard style={styles.stateCard}>
      <Text style={styles.stateTitle}>{title}</Text>
      {message ? <Text style={styles.stateMessage}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <StitchButton
          title={actionLabel}
          onPress={onAction}
          variant="primary"
          style={styles.stateAction}
        />
      ) : null}
    </StitchCard>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <StitchCard style={styles.errorCard}>
      <Text style={styles.errorTitle}>Unable to load data</Text>
      <Text style={styles.errorMessage}>{message}</Text>
      {onRetry ? (
        <StitchButton
          title="Retry"
          onPress={onRetry}
          variant="secondary"
          style={styles.stateAction}
        />
      ) : null}
    </StitchCard>
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search...',
  onClear,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onClear?: () => void;
}) {
  return (
    <View style={styles.searchWrap}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={stitchColors.outline}
        style={styles.searchInput}
        returnKeyType="search"
        accessibilityLabel={placeholder}
      />
      {value.length > 0 ? (
        <TouchableOpacity
          onPress={() => {
            onChangeText('');
            onClear?.();
          }}
          style={styles.clearBtn}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Text style={styles.clearBtnText}>Clear</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function FilterChips({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
      style={styles.chipsScroll}
    >
      {options.map((opt) => {
        const active = opt.value === selected;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function FormField({
  label,
  required = false,
  error,
  inputProps,
}: {
  label: string;
  required?: boolean;
  error?: string | null;
  inputProps: TextInputProps;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.requiredMark}> *</Text> : null}
      </Text>
      <TextInput
        placeholderTextColor={stitchColors.outline}
        {...inputProps}
        style={[
          styles.fieldInput,
          error ? styles.fieldInputError : null,
          inputProps.style,
        ]}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: stitchColors.surface,
    borderRadius: stitchRadius.lg,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    padding: stitchSpacing.lg,
    marginBottom: stitchSpacing.md,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: stitchRadius.sm,
    paddingHorizontal: stitchSpacing.sm,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  button: {
    borderRadius: stitchRadius.md,
    paddingVertical: stitchSpacing.md,
    paddingHorizontal: stitchSpacing.lg,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSecondary: {
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: stitchSpacing.md,
    gap: stitchSpacing.sm,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: stitchColors.onSurface,
  },
  headerSubtitle: {
    fontSize: 13,
    color: stitchColors.onSurfaceVariant,
    marginTop: 2,
  },
  headerRight: {
    flexShrink: 0,
  },
  centerBox: {
    paddingVertical: stitchSpacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerMessage: {
    marginTop: stitchSpacing.sm,
    fontSize: 13,
    color: stitchColors.onSurfaceVariant,
  },
  skeletonLine: {
    backgroundColor: stitchColors.surfaceDim,
    borderRadius: stitchRadius.sm,
  },
  stateCard: {
    alignItems: 'center',
    paddingVertical: stitchSpacing.xl,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: stitchColors.onSurface,
    textAlign: 'center',
  },
  stateMessage: {
    fontSize: 13,
    color: stitchColors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: stitchSpacing.xs,
  },
  stateAction: {
    marginTop: stitchSpacing.md,
    minWidth: 140,
  },
  errorCard: {
    borderColor: stitchColors.errorContainer,
    backgroundColor: stitchColors.errorContainer,
    alignItems: 'center',
    paddingVertical: stitchSpacing.lg,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: stitchColors.onErrorContainer,
  },
  errorMessage: {
    fontSize: 13,
    color: stitchColors.onErrorContainer,
    textAlign: 'center',
    marginTop: stitchSpacing.xs,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: stitchColors.surface,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    borderRadius: stitchRadius.md,
    paddingHorizontal: stitchSpacing.md,
    marginBottom: stitchSpacing.sm,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: stitchColors.onSurface,
    paddingVertical: stitchSpacing.sm,
  },
  clearBtn: {
    paddingHorizontal: stitchSpacing.sm,
    paddingVertical: 4,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: stitchColors.primary,
  },
  chipsScroll: {
    marginBottom: stitchSpacing.md,
    flexGrow: 0,
  },
  chipsRow: {
    gap: stitchSpacing.sm,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: 7,
    borderRadius: stitchRadius.full,
    backgroundColor: stitchColors.surface,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
  },
  chipActive: {
    backgroundColor: stitchColors.primary,
    borderColor: stitchColors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: stitchColors.onSurfaceVariant,
  },
  chipTextActive: {
    color: stitchColors.onPrimary,
  },
  fieldWrap: {
    marginBottom: stitchSpacing.md,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: stitchColors.onSurface,
    marginBottom: 6,
  },
  requiredMark: {
    color: stitchColors.error,
  },
  fieldInput: {
    backgroundColor: stitchColors.surface,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    borderRadius: stitchRadius.md,
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: stitchSpacing.sm,
    fontSize: 14,
    color: stitchColors.onSurface,
    minHeight: 44,
  },
  fieldInputError: {
    borderColor: stitchColors.error,
  },
  fieldError: {
    fontSize: 12,
    color: stitchColors.error,
    marginTop: 4,
  },
});
