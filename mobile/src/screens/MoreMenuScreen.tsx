import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ScreenHeader, StitchButton, StitchCard } from '../components/StitchUI';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';

interface MenuItem {
  label: string;
  screen: string;
  subtitle?: string;
}

interface MoreMenuScreenProps {
  roles: string[];
  isManagerOrAdmin: boolean;
  isPayrollOrAdmin: boolean;
  isExpenseAdmin: boolean;
  isReportsAuthorized: boolean;
  isCompanyAdmin: boolean;
  isRecruitmentAuthorized: boolean;
  onNavigate: (screen: any) => void;
  onLogout: () => void;
}

export default function MoreMenuScreen({
  isManagerOrAdmin,
  isPayrollOrAdmin,
  isExpenseAdmin,
  isReportsAuthorized,
  isCompanyAdmin,
  isRecruitmentAuthorized,
  onNavigate,
  onLogout,
}: MoreMenuScreenProps) {
  const personalItems: MenuItem[] = [
    { label: 'Profile', screen: 'profile', subtitle: 'Personal details & company info' },
    { label: 'Shifts', screen: 'shifts', subtitle: 'Schedule, roster & change requests' },
    { label: 'My Expenses', screen: 'my-expenses', subtitle: 'Submit & track expense claims' },
    { label: 'Reimbursements', screen: 'reimbursements', subtitle: 'Reimbursement claims & receipts' },
    { label: 'Salary Advances', screen: 'salary-advance', subtitle: 'Advance requests & installments' },
    { label: 'Documents', screen: 'documents', subtitle: 'HR documents & letters' },
    { label: 'Helpdesk', screen: 'helpdesk', subtitle: 'Support tickets' },
    { label: 'Notifications', screen: 'notifications', subtitle: 'Alerts & updates' },
    { label: 'Announcements', screen: 'announcements', subtitle: 'Company announcements' },
    { label: 'Holidays', screen: 'holidays', subtitle: 'Holiday calendar' },
    { label: 'Security', screen: 'security-settings', subtitle: 'Password & session security' },
  ];

  const adminItems: MenuItem[] = [];
  if (isManagerOrAdmin || isPayrollOrAdmin || isExpenseAdmin) {
    adminItems.push({
      label: 'Approvals Center',
      screen: 'approvals-center',
      subtitle: 'Unified pending approvals',
    });
  }
  if (isManagerOrAdmin) {
    adminItems.push({ label: 'Manager Dashboard', screen: 'manager-dashboard' });
    adminItems.push({ label: 'Employees', screen: 'employees' });
    adminItems.push({ label: 'Performance', screen: 'performance' });
    adminItems.push({ label: 'Onboarding', screen: 'onboarding' });
  }
  if (isExpenseAdmin) {
    adminItems.push({ label: 'Admin Expenses', screen: 'admin-expenses' });
  }
  if (isPayrollOrAdmin) {
    adminItems.push({ label: 'Payroll Adjustments', screen: 'payroll-adjustments' });
  }
  if (isReportsAuthorized) {
    adminItems.push({ label: 'Reports & Analytics', screen: 'reports-analytics' });
    adminItems.push({ label: 'Saved Reports', screen: 'saved-reports' });
  }
  if (isRecruitmentAuthorized) {
    adminItems.push({ label: 'Recruitment', screen: 'recruitment' });
  }
  if (isCompanyAdmin) {
    adminItems.push({ label: 'Subscriptions', screen: 'subscriptions' });
    adminItems.push({ label: 'Subscription Invoices', screen: 'subscription-invoices' });
    adminItems.push({ label: 'Tenants', screen: 'tenants' });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader title="More" subtitle="All modules and settings" />

      <Text style={styles.sectionTitle}>My Workspace</Text>
      <StitchCard style={styles.menuCard}>
        {personalItems.map((item, idx) => (
          <TouchableOpacity
            key={item.screen}
            onPress={() => onNavigate(item.screen)}
            style={[styles.menuRow, idx < personalItems.length - 1 && styles.menuRowBorder]}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuLabel}>{item.label}</Text>
              {item.subtitle ? <Text style={styles.menuSub}>{item.subtitle}</Text> : null}
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        ))}
      </StitchCard>

      {adminItems.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Management & Admin</Text>
          <StitchCard style={styles.menuCard}>
            {adminItems.map((item, idx) => (
              <TouchableOpacity
                key={item.screen}
                onPress={() => onNavigate(item.screen)}
                style={[styles.menuRow, idx < adminItems.length - 1 && styles.menuRowBorder]}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  {item.subtitle ? <Text style={styles.menuSub}>{item.subtitle}</Text> : null}
                </View>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            ))}
          </StitchCard>
        </>
      ) : null}

      <View style={styles.logoutWrap}>
        <StitchButton title="Logout" variant="danger" onPress={onLogout} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, paddingBottom: 32 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: stitchColors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: stitchSpacing.sm,
    marginTop: stitchSpacing.xs,
  },
  menuCard: { padding: 0, overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: stitchSpacing.lg,
    paddingVertical: stitchSpacing.md,
    minHeight: 48,
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: stitchColors.outlineVariant,
  },
  menuTextWrap: { flex: 1 },
  menuLabel: { fontSize: 15, fontWeight: '600', color: stitchColors.onSurface },
  menuSub: { fontSize: 12, color: stitchColors.onSurfaceVariant, marginTop: 2 },
  chevron: { fontSize: 20, color: stitchColors.outline, marginLeft: stitchSpacing.sm },
  logoutWrap: { marginTop: stitchSpacing.md },
});
