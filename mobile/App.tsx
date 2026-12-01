
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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

import { getStoredSessionMeta } from './src/services/api';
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
  | 'admin-expenses';

function canManageExpenses(roles: string[]): boolean {
  return roles.some((role) => {
    const normalized = role.toUpperCase();

    return (
      normalized === 'COMPANY_ADMIN' ||
      normalized === 'SUPER_ADMIN' ||
      normalized === 'HR_MANAGER' ||
      normalized === 'ACCOUNTANT' ||
      normalized === 'PERM_EXPENSE:APPROVE' ||
      normalized === 'ROLE_COMPANY_ADMIN' ||
      normalized === 'ROLE_SUPER_ADMIN' ||
      normalized === 'ROLE_HR_MANAGER' ||
      normalized === 'ROLE_ACCOUNTANT'
    );
  });
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState<string>('');
  const [roles, setRoles] = useState<string[]>([]);
  const [memberships, setMemberships] = useState<TenantMembership[]>([]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeScreen, setActiveScreen] =
    useState<AppScreen>('recruitment');
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(
    null,
  );
  const [previousScreen, setPreviousScreen] =
    useState<'my-expenses' | 'admin-expenses'>('my-expenses');

  const isExpenseAdmin = canManageExpenses(roles);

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

  async function handleLogin() {
    if (!email.trim() || !password) {
      setAuthError('Email and password are required.');
      return;
    }

    setAuthLoading(true);
    setAuthError('');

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
    setActiveScreen('recruitment');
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
    if (screen === 'admin-expenses' && !isExpenseAdmin) {
      return;
    }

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
    return (
      <SafeAreaView style={styles.authContainer}>
        <View style={styles.authCard}>
          <Text style={styles.brand}>HRMS Pro Mobile</Text>
          <Text style={styles.subtitle}>
            Sign in to access Recruitment and Expenses
          </Text>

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
              label="Recruitment"
              active={activeScreen === 'recruitment'}
              onPress={() => navigateTo('recruitment')}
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
          </ScrollView>
        )}

      <View style={styles.screenContainer}>
        {activeScreen === 'recruitment' && (
          <RecruitmentScreen token={token} roles={roles} />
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
  screenContainer: {
    flex: 1,
  },
});
