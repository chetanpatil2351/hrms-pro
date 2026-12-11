import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  activateEmployee,
  createEmployee,
  deactivateEmployee,
  listEmployees,
  updateEmployee,
  type EmployeeItem,
} from '../services/employeeService';

const HR_ADMIN_ROLES = ['COMPANY_ADMIN', 'HR_MANAGER', 'SUPER_ADMIN'];

export default function EmployeeManagementScreen({ roles = [] }: { roles?: string[] }) {
  const canManage = roles.some((r) => HR_ADMIN_ROLES.includes(r.replace(/^ROLE_/, '').toUpperCase()));
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeItem | null>(null);
  const [formMode, setFormMode] = useState<'none' | 'add' | 'edit'>('none');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listEmployees();
      setEmployees(data);
    } catch (e: any) {
      setError(e?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openAddForm = () => {
    setSelectedEmployee(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setDepartment('');
    setDesignation('');
    setFormMode('add');
    setError(null);
    setSuccess(null);
  };

  const openEditForm = (emp: EmployeeItem) => {
    setSelectedEmployee(emp);
    setFirstName(emp.firstName || '');
    setLastName(emp.lastName || '');
    setEmail(emp.email || '');
    setDepartment(emp.department || '');
    setDesignation(emp.designation || '');
    setFormMode('edit');
    setError(null);
    setSuccess(null);
  };

  const handleSave = async () => {
    if (submitting) return;
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('First name, last name, and email are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        ...(department.trim() ? { department: department.trim() } : {}),
        ...(designation.trim() ? { designation: designation.trim() } : {}),
      };
      if (formMode === 'add') {
        await createEmployee(payload);
        setSuccess('Employee added.');
      } else if (formMode === 'edit' && selectedEmployee) {
        await updateEmployee(selectedEmployee.id, payload);
        setSuccess('Employee updated.');
      }
      setFormMode('none');
      setSelectedEmployee(null);
      await load();
    } catch (e: any) {
      setError(e?.message || 'Failed to save employee');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = (emp: EmployeeItem) => {
    const isActive = (emp.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
    const actionLabel = isActive ? 'Deactivate' : 'Activate';
    Alert.alert(`${actionLabel} Employee`, `${actionLabel} ${emp.firstName} ${emp.lastName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: actionLabel,
        style: isActive ? 'destructive' : 'default',
        onPress: async () => {
          setActingId(emp.id);
          setError(null);
          setSuccess(null);
          try {
            if (isActive) {
              await deactivateEmployee(emp.id);
            } else {
              await activateEmployee(emp.id);
            }
            setSuccess(`Employee ${actionLabel.toLowerCase()}d.`);
            await load();
          } catch (e: any) {
            setError(e?.message || `Failed to ${actionLabel.toLowerCase()} employee`);
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const filtered = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(q) ||
      (emp.email || '').toLowerCase().includes(q) ||
      (emp.department || '').toLowerCase().includes(q) ||
      (emp.designation || '').toLowerCase().includes(q);
    const empStatus = (emp.status || 'ACTIVE').toUpperCase();
    const matchesStatus = statusFilter === 'ALL' || empStatus === statusFilter;
    return matchesQuery && matchesStatus;
  });

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Employee Management</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {canManage && formMode === 'none' && (
            <TouchableOpacity onPress={openAddForm} style={[styles.refreshBtn, { backgroundColor: '#16a34a' }]}>
              <Text style={styles.refreshText}>+ Add</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => void load()} style={styles.refreshBtn}>
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {formMode !== 'none' && canManage && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{formMode === 'add' ? 'Add Employee' : 'Edit Employee'}</Text>
          <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="First Name *" />
          <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Last Name *" />
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Work Email *" autoCapitalize="none" keyboardType="email-address" />
          <TextInput style={styles.input} value={department} onChangeText={setDepartment} placeholder="Department" />
          <TextInput style={styles.input} value={designation} onChangeText={setDesignation} placeholder="Designation" />
          <View style={styles.actionRow}>
            <TouchableOpacity onPress={() => void handleSave()} disabled={submitting} style={[styles.smallBtn, { backgroundColor: '#2563eb' }]}>
              <Text style={styles.smallBtnText}>{submitting ? 'Saving...' : 'Save'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setFormMode('none')} disabled={submitting} style={[styles.smallBtn, { backgroundColor: '#64748b' }]}>
              <Text style={styles.smallBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <TextInput
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholder="Search by name, email, department..."
      />

      <View style={styles.filterRow}>
        {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setStatusFilter(f)}
            style={[styles.filterChip, statusFilter === f && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, statusFilter === f && styles.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {success && <Text style={styles.success}>{success}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator size="large" color="#2563eb" />}
      {!loading && !error && filtered.length === 0 && (
        <Text style={styles.empty}>No employees found.</Text>
      )}

      {filtered.map((emp) => (
        <View key={emp.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {emp.firstName} {emp.lastName}
          </Text>
          <Text style={styles.itemText}>{emp.email}</Text>
          <Text style={styles.itemText}>
            {emp.designation || 'Staff'} • {emp.department || 'General'}
          </Text>
          <Text style={styles.status}>Status: {emp.status || 'ACTIVE'}</Text>
          {canManage && (
            <View style={styles.actionRow}>
              <TouchableOpacity onPress={() => openEditForm(emp)} style={[styles.smallBtn, { backgroundColor: '#2563eb' }]}>
                <Text style={styles.smallBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleToggleStatus(emp)}
                disabled={actingId === emp.id}
                style={[
                  styles.smallBtn,
                  { backgroundColor: (emp.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? '#dc2626' : '#16a34a' },
                ]}
              >
                <Text style={styles.smallBtnText}>
                  {(emp.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  refreshBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#2563eb', borderRadius: 6 },
  refreshText: { color: '#fff', fontWeight: '600' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  itemText: { fontSize: 13, color: '#475569', marginTop: 2 },
  status: { fontSize: 12, color: '#16a34a', marginTop: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, padding: 10, marginBottom: 10, backgroundColor: '#fff' },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#e2e8f0' },
  filterChipActive: { backgroundColor: '#2563eb' },
  filterText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  filterTextActive: { color: '#fff' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  smallBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  smallBtnText: { color: '#fff', fontWeight: '600', fontSize: 12 },
  error: { color: '#dc2626', marginBottom: 12 },
  success: { color: '#16a34a', marginBottom: 12 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 24 },
});
