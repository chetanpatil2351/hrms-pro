import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import RecruitmentScreen from './src/screens/RecruitmentScreen';
import PayslipScreen from './src/screens/PayslipScreen';
import { getStoredSessionMeta } from './src/services/api';
import {
  getMemberships,
  login,
  logout,
  switchTenant,
  type TenantMembership,
} from './src/services/authService';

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
      setAuthError(err instanceof Error ? err.message : 'Company selection failed');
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
          <Text style={styles.subtitle}>Sign in to access Recruitment &amp; ATS</Text>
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
            <Text style={styles.primaryBtnText}>{authLoading ? 'Signing in...' : 'Sign In'}</Text>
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
          {memberships.map(m => (
            <TouchableOpacity
              key={m.membershipId}
              style={styles.companyBtn}
              onPress={() => void handleSelectTenant(m.tenantId)}
              disabled={authLoading}
            >
              <Text style={styles.companyTitle}>{m.tenantName}</Text>
              <Text style={styles.companyMeta}>{m.roles?.join(', ') || 'Member'}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.logoutBtn} onPress={() => void handleLogout()}>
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
        <View>
          <Text style={styles.headerBrand}>HRMS Pro Recruitment</Text>
          <Text style={styles.headerTenant}>{tenantName || 'Active Workspace'}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => void handleLogout()}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
      <RecruitmentScreen token={token} roles={roles} />
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f6f7fb' },
  authContainer: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#171d2d' },
  authCard: { backgroundColor: '#fff', borderRadius: 14, padding: 20, gap: 12 },
  brand: { fontSize: 22, fontWeight: '800', color: '#171d2d' },
  subtitle: { fontSize: 13, color: '#64748b', marginBottom: 4 },
  error: { backgroundColor: '#fee2e2', color: '#b91c1c', padding: 10, borderRadius: 8, fontSize: 13 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 14 },
  primaryBtn: { backgroundColor: '#6257e8', padding: 13, borderRadius: 8, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  companyBtn: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', gap: 2 },
  companyTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  companyMeta: { fontSize: 12, color: '#64748b' },
  appShell: { flex: 1, backgroundColor: '#f6f7fb' },
  header: { backgroundColor: '#171d2d', paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerBrand: { color: '#fff', fontSize: 16, fontWeight: '800' },
  headerTenant: { color: '#a5b4fc', fontSize: 12 },
  logoutBtn: { backgroundColor: '#303954', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignItems: 'center' },
  logoutText: { color: '#fff', fontSize: 12, fontWeight: '600' },
});
