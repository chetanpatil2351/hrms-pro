import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, SafeAreaView, StyleSheet, Text, TouchableOpacity, View, ScrollView } from 'react-native';
import { getMyPayslips, downloadPayslip, type PayslipDto } from '../services/payrollService';

export default function PayslipScreen() {
  const [loading, setLoading] = useState(true);
  const [payslips, setPayslips] = useState<PayslipDto[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    void loadPayslips();
  }, []);

  async function loadPayslips() {
    setLoading(true);
    setInfoMessage(null);
    try {
      const list = await getMyPayslips();
      setPayslips(list);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load payslips';
      if (msg.toLowerCase().includes('no employee profile linked')) {
        setInfoMessage('No employee profile is linked to this account. Payslips are available only for users with an employee profile.');
      } else {
        Alert.alert('Error', msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload(p: PayslipDto) {
    setDownloadingId(p.id);
    try {
      const fileName = `Payslip-${p.year}-${p.month}.pdf`;
      await downloadPayslip(p.employeeId, p.payrollPeriodId, fileName);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Payslips</Text>
      </View>
      {loading ? (
        <ActivityIndicator size="large" color="#6257e8" style={{ marginTop: 32 }} />
      ) : (
        <ScrollView style={styles.list}>
          {infoMessage ? (
            <Text style={styles.empty}>{infoMessage}</Text>
          ) : payslips.length === 0 ? (
            <Text style={styles.empty}>No payslips available.</Text>
          ) : (
            payslips.map(p => (
              <View key={p.id} style={styles.card}>
                <Text style={styles.cardTitle}>Period: {p.year}-{p.month}</Text>
                <Text style={styles.cardSub}>Net Salary: {p.netSalary}</Text>
                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => void handleDownload(p)}
                  disabled={downloadingId === p.id}
                >
                  <Text style={styles.downloadBtnText}>"
                    {downloadingId === p.id ? 'Downloading…' : 'Download PDF'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7fb' },
  header: { backgroundColor: '#171d2d', paddingHorizontal: 16, paddingVertical: 12 },
  title: { color: '#fff', fontSize: 16, fontWeight: '800' },
  list: { flex: 1, padding: 12 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 24 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  cardSub: { fontSize: 13, color: '#475569', marginVertical: 4 },
  downloadBtn: { backgroundColor: '#6257e8', paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  downloadBtnText: { color: '#fff', fontWeight: '600' },
});
