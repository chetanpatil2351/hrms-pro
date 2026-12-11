
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import RecruitmentScreen from './src/screens/RecruitmentScreen';
import MyExpensesScreen from './src/screens/expenses/MyExpensesScreen';
import SubmitExpenseScreen from './src/screens/expenses/SubmitExpenseScreen';
import ExpenseDetailsScreen from './src/screens/expenses/ExpenseDetailsScreen';
import AdminExpensesScreen from './src/screens/expenses/AdminExpensesScreen';
import TenantManagementScreen from './src/screens/TenantManagementScreen';
import EmployeeManagementScreen from './src/screens/EmployeeManagementScreen';
import AttendanceManagementScreen from './src/screens/AttendanceManagementScreen';
import ShiftManagementScreen from './src/screens/ShiftManagementScreen';
import LeaveManagementScreen from './src/screens/LeaveManagementScreen';
import SalaryAdvanceScreen from './src/screens/SalaryAdvanceScreen';
import PayrollAdjustmentsScreen from './src/screens/PayrollAdjustmentsScreen';
import ReimbursementScreen from './src/screens/ReimbursementScreen';
import SavedReportsScreen from './src/screens/SavedReportsScreen';
import ReportsAnalyticsScreen from './src/screens/ReportsAnalyticsScreen';
import SubscriptionManagementScreen from './src/screens/SubscriptionManagementScreen';
import SubscriptionInvoicesScreen from './src/screens/SubscriptionInvoicesScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import PerformanceScreen from './src/screens/PerformanceScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import ManagerDashboardScreen from './src/screens/ManagerDashboardScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SecuritySettingsScreen from './src/screens/SecuritySettingsScreen';
import PayslipScreen from './src/screens/PayslipScreen';
import DocumentsScreen from './src/screens/DocumentsScreen';
import HolidaysScreen from './src/screens/HolidaysScreen';
import HelpdeskScreen from './src/screens/HelpdeskScreen';
import AnnouncementsScreen from './src/screens/AnnouncementsScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import AuthRecoveryScreen from './src/screens/AuthRecoveryScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import AcceptInvitationScreen from './src/screens/AcceptInvitationScreen';
import ApprovalsCenterScreen from './src/screens/ApprovalsCenterScreen';
import MoreMenuScreen from './src/screens/MoreMenuScreen';

import { getStoredSessionMeta } from './src/services/api';
import { getMyProfile } from './src/services/employeeService';
import {
  getMemberships,
  login,
  logout,
  switchTenant,
  type TenantMembership,
} from './src/services/authService';

type AppScreen =
  | 'recruitment'
  | 'my-expenses'
  | 'submit-expense'
  | 'expense-details'
  | 'admin-expenses'
  | 'tenants'
  | 'employees'
  | 'attendance'
  | 'shifts'
  | 'leaves'
  | 'salary-advance'
  | 'payroll-adjustments'
  | 'reimbursements'
  | 'saved-reports'
  | 'reports-analytics'
  | 'subscriptions'
  | 'subscription-invoices'
  | 'notifications'
  | 'performance'
  | 'dashboard'
  | 'manager-dashboard'
  | 'profile'
  | 'security-settings'
  | 'payslips'
  | 'documents'
  | 'holidays'
  | 'helpdesk'
  | 'announcements'
  | 'onboarding'
  | 'auth-recovery'
  | 'approvals-center'
  | 'more';

function hasAnyRole(roles: string[], allowed: string[]): boolean {
  return roles.some((role) => allowed.includes(role.replace(/^ROLE_/, '').toUpperCase()));
}

function canManageExpenses(roles: string[]): boolean {
  return (
    hasAnyRole(roles, ['COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'ACCOUNTANT']) ||
    roles.some((r) => r.toUpperCase() === 'PERM_EXPENSE:APPROVE')
  );
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState<string>('');
  const [roles, setRoles] = useState<string[]>([]);
  const [memberships, setMemberships] = useState<TenantMembership[]>([]);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);
  const [employeeProfileLoading, setEmployeeProfileLoading] = useState(false);
  const [employeeProfileError, setEmployeeProfileError] = useState<string | null>(null);

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot-password' | 'accept-invitation'>('login');
  const [inviteToken, setInviteToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');

  const [activeScreen, setActiveScreen] =
    useState<AppScreen>('attendance');
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(
    null,
  );
  const [previousScreen, setPreviousScreen] =
    useState<'my-expenses' | 'admin-expenses'>('my-expenses');

  const isExpenseAdmin = canManageExpenses(roles);
  const isManagerOrAdmin = hasAnyRole(roles, ['MANAGER', 'BRANCH_MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN']);
  const isPayrollOrAdmin = hasAnyRole(roles, ['PAYROLL_MANAGER', 'ACCOUNTANT', 'COMPANY_ADMIN', 'SUPER_ADMIN']);
  const isReportsAuthorized = hasAnyRole(roles, ['MANAGER', 'BRANCH_MANAGER', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ACCOUNTANT', 'COMPANY_ADMIN', 'SUPER_ADMIN']);
  const isCompanyAdmin = hasAnyRole(roles, ['COMPANY_ADMIN', 'SUPER_ADMIN']);
  const isRecruitmentAuthorized = hasAnyRole(roles, ['COMPANY_ADMIN', 'HR_MANAGER', 'SUPER_ADMIN']);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeScreen !== 'dashboard') {
        setActiveScreen('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeScreen]);

  useEffect(() => {
    void (async () => {
      try {
        const session = await getStoredSessionMeta();

        if (session.accessToken) {
          setToken(session.accessToken);
          setTenantId(session.tenantId);
          setTenantName(session.tenantName || '');
          setRoles(session.roles);

          if (!session.tenantId) {
            const list = await getMemberships().catch(() => []);
            setMemberships(list);
          }
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!token || !tenantId) {
      setCurrentEmployeeId(null);
      setEmployeeProfileError(null);
      return;
    }
    let mounted = true;
    setEmployeeProfileLoading(true);
    setEmployeeProfileError(null);
    void (async () => {
      try {
        const profile = await getMyProfile();
        if (mounted) {
          setCurrentEmployeeId(profile?.id ?? null);
        }
      } catch (err) {
        if (mounted) {
          setCurrentEmployeeId(null);
          setEmployeeProfileError(
            err instanceof Error ? err.message : 'No employee profile linked to this account.'
          );
        }
      } finally {
        if (mounted) {
          setEmployeeProfileLoading(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [token, tenantId]);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setAuthError('Email and password are required.');
      return;
    }

    setAuthLoading(true);
    setAuthError('');
    setAuthSuccess('');

    try {
      const auth = await login(email.trim(), password);

      setToken(auth.accessToken);
      setTenantId(auth.activeTenantId);
      setTenantName(auth.activeTenantName || '');
      setRoles(auth.roles || []);

      if (!auth.activeTenantId) {
        const list = await getMemberships();
        setMemberships(list);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSelectTenant(id: string) {
    setAuthLoading(true);
    setAuthError('');
    setAuthSuccess('');

    try {
      const auth = await switchTenant(id);

      setToken(auth.accessToken);
      setTenantId(auth.activeTenantId);
      setTenantName(auth.activeTenantName || '');
      setRoles(auth.roles || []);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Company selection failed',
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await logout();

    setToken(null);
    setTenantId(null);
    setTenantName('');
    setRoles([]);
    setMemberships([]);
    setCurrentEmployeeId(null);
    setEmployeeProfileError(null);
    setActiveScreen('dashboard');
    setSelectedExpenseId(null);
  }

  function openExpenseDetails(
    expenseId: string,
    source: 'my-expenses' | 'admin-expenses',
  ) {
    setSelectedExpenseId(expenseId);
    setPreviousScreen(source);
    setActiveScreen('expense-details');
  }

  function navigateTo(screen: AppScreen) {
    if (screen === 'admin-expenses' && !isExpenseAdmin) return;
    if ((screen === 'manager-dashboard' || screen === 'employees') && !isManagerOrAdmin) return;
    if (screen === 'payroll-adjustments' && !isPayrollOrAdmin) return;
    if ((screen === 'reports-analytics' || screen === 'saved-reports') && !isReportsAuthorized) return;
    if ((screen === 'tenants' || screen === 'subscriptions' || screen === 'subscription-invoices') && !isCompanyAdmin) return;
    if (screen === 'recruitment' && !isRecruitmentAuthorized) return;

    setActiveScreen(screen);
  }

  if (booting) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6257e8" />
        <StatusBar style="auto" />
      </SafeAreaView>
    );
  }

  if (!token) {
    if (authMode === 'forgot-password') {
      return (
        <AuthRecoveryScreen
          onBack={() => {
            setAuthMode('login');
            setAuthError('');
          }}
          onResetSuccess={() => {
            setAuthError('');
            setAuthSuccess('Password reset! Please sign in with your new password.');
            setAuthMode('login');
          }}
        />
      );
    }

    if (authMode === 'accept-invitation') {
      return (
        <AcceptInvitationScreen
          initialToken={inviteToken}
          onBack={() => {
            setAuthMode('login');
            setInviteToken('');
            setAuthError('');
          }}
          onAccepted={(auth) => {
            if (auth) {
              setToken(auth.accessToken);
              setTenantId(auth.activeTenantId);
              setTenantName(auth.activeTenantName || '');
              setRoles(auth.roles || []);
              setActiveScreen('dashboard');
            } else {
              setAuthSuccess('Invitation accepted! Please sign in with your new password.');
              setAuthMode('login');
            }
          }}
        />
      );
    }

    if (authMode === 'register') {
      return (
        <RegisterScreen
          onNavigateToLogin={() => {
            setAuthMode('login');
            setAuthError('');
          }}
          onRegistered={(registeredEmail) => {
            setEmail(registeredEmail);
            setPassword('');
            setAuthError('');
            setAuthSuccess('Account created! Please sign in.');
            setAuthMode('login');
          }}
        />
      );
    }

    return (
      <SafeAreaView style={styles.authContainer}>
        <View style={styles.authCard}>
          <Text style={styles.brand}>HRMS Pro Mobile</Text>
          <Text style={styles.subtitle}>
            Sign in to access Recruitment and Expenses
          </Text>

          {authSuccess ? (
            <Text style={styles.success}>{authSuccess}</Text>
          ) : null}
          {authError ? <Text style={styles.error}>{authError}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Work Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => void handleLogin()}
            disabled={authLoading}
          >
            <Text style={styles.primaryBtnText}>
              {authLoading ? 'Signing in...' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.authLinkRow}
            onPress={() => {
              setAuthError('');
              setAuthSuccess('');
              setAuthMode('forgot-password');
            }}
            disabled={authLoading}
          >
            <Text style={styles.authLinkAccent}>Forgot Password?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.authLinkRow}
            onPress={() => {
              setAuthError('');
              setAuthSuccess('');
              setAuthMode('register');
            }}
            disabled={authLoading}
          >
            <Text style={styles.authLinkMuted}>
              Don't have an account?{' '}
              <Text style={styles.authLinkAccent}>Create Account</Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.authLinkRow}
            onPress={() => {
              setAuthError('');
              setAuthSuccess('');
              setAuthMode('accept-invitation');
            }}
            disabled={authLoading}
          >
            <Text style={styles.authLinkMuted}>
              Have an invitation?{' '}
              <Text style={styles.authLinkAccent}>Accept Invitation</Text>
            </Text>
          </TouchableOpacity>
        </View>

        <StatusBar style="auto" />
      </SafeAreaView>
    );
  }

  if (!tenantId) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <View style={styles.authCard}>
          <Text style={styles.brand}>Select Company</Text>

          {authError ? <Text style={styles.error}>{authError}</Text> : null}

          {memberships.map((m) => (
            <TouchableOpacity
              key={m.membershipId}
              style={styles.companyBtn}
              onPress={() => void handleSelectTenant(m.tenantId)}
              disabled={authLoading}
            >
              <Text style={styles.companyTitle}>{m.tenantName}</Text>
              <Text style={styles.companyMeta}>
                {m.roles?.join(', ') || 'Member'}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => void handleLogout()}
          >
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <StatusBar style="auto" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.appShell}>
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <Text style={styles.headerBrand}>HRMS Pro</Text>
          <Text style={styles.headerTenant}>
            {tenantName || 'Active Workspace'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => void handleLogout()}
        >
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {activeScreen !== 'submit-expense' &&
        activeScreen !== 'expense-details' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.navigation}
            contentContainerStyle={styles.navigationContent}
          >
            <NavButton
              label="Dashboard"
              active={activeScreen === 'dashboard'}
              onPress={() => navigateTo('dashboard')}
            />
            {isManagerOrAdmin && (
              <NavButton
                label="Manager"
                active={activeScreen === 'manager-dashboard'}
                onPress={() => navigateTo('manager-dashboard')}
              />
            )}
            <NavButton
              label="Attendance"
              active={activeScreen === 'attendance'}
              onPress={() => navigateTo('attendance')}
            />
            {isManagerOrAdmin && (
              <NavButton
                label="Employees"
                active={activeScreen === 'employees'}
                onPress={() => navigateTo('employees')}
              />
            )}
            {isRecruitmentAuthorized && (
              <NavButton
                label="Recruitment"
                active={activeScreen === 'recruitment'}
                onPress={() => navigateTo('recruitment')}
              />
            )}
            <NavButton
              label="Shifts"
              active={activeScreen === 'shifts'}
              onPress={() => navigateTo('shifts')}
            />
            <NavButton
              label="Leaves"
              active={activeScreen === 'leaves'}
              onPress={() => navigateTo('leaves')}
            />
            <NavButton
              label="My Expenses"
              active={activeScreen === 'my-expenses'}
              onPress={() => navigateTo('my-expenses')}
            />

            {isExpenseAdmin && (
              <NavButton
                label="Admin Expenses"
                active={activeScreen === 'admin-expenses'}
                onPress={() => navigateTo('admin-expenses')}
              />
            )}
            <NavButton
              label="Salary Advance"
              active={activeScreen === 'salary-advance'}
              onPress={() => navigateTo('salary-advance')}
            />
            {isPayrollOrAdmin && (
              <NavButton
                label="Payroll Adj."
                active={activeScreen === 'payroll-adjustments'}
                onPress={() => navigateTo('payroll-adjustments')}
              />
            )}
            <NavButton
              label="Reimbursements"
              active={activeScreen === 'reimbursements'}
              onPress={() => navigateTo('reimbursements')}
            />
            <NavButton
              label="Performance"
              active={activeScreen === 'performance'}
              onPress={() => navigateTo('performance')}
            />
            <NavButton
              label="Notifications"
              active={activeScreen === 'notifications'}
              onPress={() => navigateTo('notifications')}
            />
            {isReportsAuthorized && (
              <>
                <NavButton
                  label="Reports"
                  active={activeScreen === 'reports-analytics'}
                  onPress={() => navigateTo('reports-analytics')}
                />
                <NavButton
                  label="Saved Reports"
                  active={activeScreen === 'saved-reports'}
                  onPress={() => navigateTo('saved-reports')}
                />
              </>
            )}
            {isCompanyAdmin && (
              <>
                <NavButton
                  label="Tenants"
                  active={activeScreen === 'tenants'}
                  onPress={() => navigateTo('tenants')}
                />
                <NavButton
                  label="Subscription"
                  active={activeScreen === 'subscriptions'}
                  onPress={() => navigateTo('subscriptions')}
                />
                <NavButton
                  label="Invoices"
                  active={activeScreen === 'subscription-invoices'}
                  onPress={() => navigateTo('subscription-invoices')}
                />
              </>
            )}
            <NavButton
              label="Payslips"
              active={activeScreen === 'payslips'}
              onPress={() => navigateTo('payslips')}
            />
            <NavButton
              label="Documents"
              active={activeScreen === 'documents'}
              onPress={() => navigateTo('documents')}
            />
            <NavButton
              label="Holidays"
              active={activeScreen === 'holidays'}
              onPress={() => navigateTo('holidays')}
            />
            <NavButton
              label="Announcements"
              active={activeScreen === 'announcements'}
              onPress={() => navigateTo('announcements')}
            />
            <NavButton
              label="Helpdesk"
              active={activeScreen === 'helpdesk'}
              onPress={() => navigateTo('helpdesk')}
            />
            <NavButton
              label="Profile"
              active={activeScreen === 'profile'}
              onPress={() => navigateTo('profile')}
            />
            <NavButton
              label="Security"
              active={activeScreen === 'security-settings'}
              onPress={() => navigateTo('security-settings')}
            />
            <NavButton
              label="Onboarding"
              active={activeScreen === 'onboarding'}
              onPress={() => navigateTo('onboarding')}
            />
            <NavButton
              label="Recovery"
              active={activeScreen === 'auth-recovery'}
              onPress={() => navigateTo('auth-recovery')}
            />
          </ScrollView>
        )}

      <View style={styles.screenContainer}>
        {activeScreen === 'recruitment' && (
          <RecruitmentScreen token={token} roles={roles} />
        )}
        {activeScreen === 'tenants' && <TenantManagementScreen />}
        {activeScreen === 'employees' && <EmployeeManagementScreen roles={roles} />}
        {activeScreen === 'attendance' && <AttendanceManagementScreen />}
        {activeScreen === 'shifts' && (
          <ShiftManagementScreen isManagerOrAdmin={isManagerOrAdmin} />
        )}
        {activeScreen === 'leaves' && <LeaveManagementScreen roles={roles} />}
        {activeScreen === 'salary-advance' && (
          <SalaryAdvanceScreen isPayrollOrAdmin={isPayrollOrAdmin} />
        )}
        {activeScreen === 'approvals-center' && (
          <ApprovalsCenterScreen
            roles={roles}
            onNavigate={(s) => navigateTo(s)}
          />
        )}
        {activeScreen === 'more' && (
          <MoreMenuScreen
            roles={roles}
            isManagerOrAdmin={isManagerOrAdmin}
            isPayrollOrAdmin={isPayrollOrAdmin}
            isExpenseAdmin={isExpenseAdmin}
            isReportsAuthorized={isReportsAuthorized}
            isCompanyAdmin={isCompanyAdmin}
            isRecruitmentAuthorized={isRecruitmentAuthorized}
            onNavigate={(s) => navigateTo(s)}
            onLogout={() => void handleLogout()}
          />
        )}
        {activeScreen === 'payroll-adjustments' && <PayrollAdjustmentsScreen />}
        {activeScreen === 'reimbursements' && <ReimbursementScreen roles={roles} />}
        {activeScreen === 'saved-reports' && <SavedReportsScreen />}
        {activeScreen === 'reports-analytics' && <ReportsAnalyticsScreen />}
        {activeScreen === 'subscriptions' && <SubscriptionManagementScreen />}
        {activeScreen === 'subscription-invoices' && <SubscriptionInvoicesScreen />}
        {activeScreen === 'notifications' && <NotificationsScreen />}
        {activeScreen === 'performance' && <PerformanceScreen token={token ?? ''} roles={roles} />}
        {activeScreen === 'dashboard' && (
          <DashboardScreen
            tenantName={tenantName}
            roles={roles}
            onNavigate={(s) => navigateTo(s)}
          />
        )}
        {activeScreen === 'manager-dashboard' && (
          <ManagerDashboardScreen onNavigate={(s) => navigateTo(s)} />
        )}
        {activeScreen === 'profile' && (
          <ProfileScreen
            tenantName={tenantName}
            tenantId={tenantId}
            roles={roles}
            onLogout={handleLogout}
          />
        )}
        {activeScreen === 'security-settings' && (
          <SecuritySettingsScreen onLogout={handleLogout} />
        )}
        {activeScreen === 'payslips' && <PayslipScreen />}
        {activeScreen === 'documents' && (
          employeeProfileLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#6257e8" />
            </View>
          ) : currentEmployeeId ? (
            <DocumentsScreen employeeId={currentEmployeeId} />
          ) : (
            <View style={styles.center}>
              <Text style={styles.error}>
                {employeeProfileError || 'An employee profile is required to view documents.'}
              </Text>
            </View>
          )
        )}
        {activeScreen === 'holidays' && <HolidaysScreen />}
        {activeScreen === 'helpdesk' && (
          employeeProfileLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#6257e8" />
            </View>
          ) : currentEmployeeId ? (
            <HelpdeskScreen employeeId={currentEmployeeId} />
          ) : (
            <View style={styles.center}>
              <Text style={styles.error}>
                {employeeProfileError || 'An employee profile is required to access helpdesk tickets.'}
              </Text>
            </View>
          )
        )}
        {activeScreen === 'announcements' && <AnnouncementsScreen />}
        {activeScreen === 'onboarding' && (
          <OnboardingScreen onDone={() => navigateTo('dashboard')} />
        )}
        {activeScreen === 'auth-recovery' && (
          <AuthRecoveryScreen onBack={() => navigateTo('dashboard')} />
        )}

        {activeScreen === 'my-expenses' && (
          <MyExpensesScreen
            onSubmitExpense={() => navigateTo('submit-expense')}
            onOpenExpense={(id) =>
              openExpenseDetails(String(id), 'my-expenses')
            }
          />
        )}

        {activeScreen === 'submit-expense' && (
          <SubmitExpenseScreen
            onCancel={() => navigateTo('my-expenses')}
            onSubmitted={() => navigateTo('my-expenses')}
          />
        )}

        {activeScreen === 'expense-details' && selectedExpenseId && (
          <ExpenseDetailsScreen
            expenseId={selectedExpenseId}
            onBack={() => navigateTo(previousScreen)}
            onUpdated={() => navigateTo(previousScreen)}
          />
        )}

        {activeScreen === 'admin-expenses' && isExpenseAdmin && (
          <AdminExpensesScreen
            onOpenExpense={(id) =>
              openExpenseDetails(String(id), 'admin-expenses')
            }
          />
        )}
      </View>

      <View style={styles.bottomNav}>
        <TouchableOpacity
          onPress={() => navigateTo('dashboard')}
          style={styles.bottomTab}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeScreen === 'dashboard' }}
        >
          <Text
            style={[
              styles.bottomTabText,
              activeScreen === 'dashboard' && styles.bottomTabTextActive,
            ]}
          >
            Home
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigateTo('attendance')}
          style={styles.bottomTab}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeScreen === 'attendance' }}
        >
          <Text
            style={[
              styles.bottomTabText,
              activeScreen === 'attendance' && styles.bottomTabTextActive,
            ]}
          >
            Attendance
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigateTo('leaves')}
          style={styles.bottomTab}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeScreen === 'leaves' }}
        >
          <Text
            style={[
              styles.bottomTabText,
              activeScreen === 'leaves' && styles.bottomTabTextActive,
            ]}
          >
            Leave
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigateTo('payslips')}
          style={styles.bottomTab}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeScreen === 'payslips' }}
        >
          <Text
            style={[
              styles.bottomTabText,
              activeScreen === 'payslips' && styles.bottomTabTextActive,
            ]}
          >
            Payroll
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigateTo('more')}
          style={styles.bottomTab}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeScreen === 'more' }}
        >
          <Text
            style={[
              styles.bottomTabText,
              activeScreen === 'more' && styles.bottomTabTextActive,
            ]}
          >
            More
          </Text>
        </TouchableOpacity>
      </View>

      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

function NavButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.navButton, active && styles.navButtonActive]}
    >
      <Text style={[styles.navText, active && styles.navTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f6f7fb',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#171d2d',
  },
  authCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  brand: {
    fontSize: 22,
    fontWeight: '800',
    color: '#171d2d',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 4,
  },
  error: {
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
  },
  success: {
    backgroundColor: '#dcfce7',
    color: '#166534',
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
  },
  authLinkRow: {
    alignItems: 'center',
    paddingTop: 6,
  },
  authLinkMuted: {
    fontSize: 13,
    color: '#64748b',
  },
  authLinkAccent: {
    color: '#6257e8',
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: '#6257e8',
    padding: 13,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  companyBtn: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    gap: 2,
  },
  companyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  companyMeta: {
    fontSize: 12,
    color: '#64748b',
  },
  appShell: {
    flex: 1,
    backgroundColor: '#f6f7fb',
  },
  header: {
    backgroundColor: '#171d2d',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  headerBrand: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  headerTenant: {
    color: '#a5b4fc',
    fontSize: 12,
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: '#303954',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  logoutText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  navigation: {
    flexGrow: 0,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9e9f0',
  },
  navigationContent: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  navButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: '#f1f1f7',
  },
  navButtonActive: {
    backgroundColor: '#6257e8',
  },
  navText: {
    color: '#5f6477',
    fontSize: 12,
    fontWeight: '700',
  },
  navTextActive: {
    color: '#fff',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  bottomTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  bottomTabTextActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  screenContainer: {
    flex: 1,
  },
});
