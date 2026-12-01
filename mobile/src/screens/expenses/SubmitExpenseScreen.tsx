
import React, { useState } from 'react';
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
import * as DocumentPicker from 'expo-document-picker';
import {
  ExpenseCategory,
  submitExpense,
} from '../../services/expenseService';

type ReceiptFile = {
  uri: string;
  name: string;
  type: string;
};

type Props = {
  onSubmitted?: () => void;
  onCancel?: () => void;
};

const CATEGORIES: { label: string; value: ExpenseCategory }[] = [
  { label: 'Travel', value: 'TRAVEL' },
  { label: 'Food', value: 'FOOD' },
  { label: 'Accommodation', value: 'ACCOMMODATION' },
  { label: 'Office Supplies', value: 'OFFICE_SUPPLIES' },
  { label: 'Fuel', value: 'FUEL' },
  { label: 'Medical', value: 'MEDICAL' },
  { label: 'Other', value: 'OTHER' },
];

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function SubmitExpenseScreen({
  onSubmitted,
  onCancel,
}: Props) {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('TRAVEL');
  const [expenseDate, setExpenseDate] = useState(getToday());
  const [description, setDescription] = useState('');
  const [receipt, setReceipt] = useState<ReceiptFile | null>(null);
  const [loading, setLoading] = useState(false);

  const pickReceipt = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'image/jpeg',
          'image/png',
          'image/webp',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) return;

      const file = result.assets[0];

      if (file.size && file.size > 5 * 1024 * 1024) {
        Alert.alert('File too large', 'Receipt must be smaller than 5 MB.');
        return;
      }

      setReceipt({
        uri: file.uri,
        name: file.name || 'receipt',
        type: file.mimeType || 'application/octet-stream',
      });
    } catch (error) {
      Alert.alert('Error', 'Unable to select receipt.');
    }
  };

  const handleSubmit = async () => {
    const parsedAmount = Number(amount);

    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Invalid amount', 'Please enter a valid expense amount.');
      return;
    }

    if (!expenseDate.trim()) {
      Alert.alert('Date required', 'Please enter the expense date.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      Alert.alert('Invalid date', 'Use YYYY-MM-DD format.');
      return;
    }

    if (!description.trim()) {
      Alert.alert('Description required', 'Please describe your expense.');
      return;
    }

    try {
      setLoading(true);

      await submitExpense({
        amount: parsedAmount,
        category,
        expenseDate,
        description: description.trim(),
        receipt: receipt || undefined,
     });

      Alert.alert(
        'Expense submitted',
        'Your expense claim has been submitted successfully.',
        [
          {
            text: 'OK',
            onPress: () => onSubmitted?.(),
          },
        ],
      );
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        'Unable to submit expense. Please try again.';

      Alert.alert('Submission failed', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Submit Expense</Text>
          <Text style={styles.subtitle}>
            Submit your expense claim for approval
          </Text>
        </View>

        {onCancel && (
          <TouchableOpacity onPress={onCancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Expense Amount (₹) *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter amount"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
        />

        <Text style={styles.label}>Expense Category *</Text>
        <View style={styles.categoryContainer}>
          {CATEGORIES.map((item) => {
            const selected = category === item.value;

            return (
              <TouchableOpacity
                key={item.value}
                style={[
                  styles.categoryChip,
                  selected && styles.selectedCategory,
                ]}
                onPress={() => setCategory(item.value)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    selected && styles.selectedCategoryText,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Expense Date *</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD"
          value={expenseDate}
          onChangeText={setExpenseDate}
          autoCapitalize="none"
        />

        <Text style={styles.label}>Description *</Text>
        <TextInput
          style={[styles.input, styles.descriptionInput]}
          placeholder="Describe why this expense was incurred..."
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          maxLength={500}
        />
        <Text style={styles.characterCount}>
          {description.length}/500
        </Text>

        <Text style={styles.label}>Receipt Attachment</Text>
        <TouchableOpacity
          style={styles.uploadBox}
          onPress={pickReceipt}
        >
          <Text style={styles.uploadIcon}>＋</Text>
          <Text style={styles.uploadTitle}>
            {receipt ? 'Change Receipt' : 'Attach Receipt'}
          </Text>
          <Text style={styles.uploadHint}>
            PDF, JPG, PNG or WEBP · Maximum 5 MB
          </Text>
        </TouchableOpacity>

        {receipt && (
          <View style={styles.receiptRow}>
            <View style={styles.receiptInfo}>
              <Text style={styles.receiptName} numberOfLines={1}>
                {receipt.name}
              </Text>
              <Text style={styles.receiptType}>{receipt.type}</Text>
            </View>

            <TouchableOpacity onPress={() => setReceipt(null)}>
              <Text style={styles.removeText}>Remove</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.disabledButton]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>
              Submit Expense Claim
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.footerNote}>
        Your expense will be sent to the authorized approver for review.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6f7fb',
  },
  content: {
    padding: 16,
    paddingBottom: 35,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: '#20243a',
  },
  subtitle: {
    fontSize: 13,
    color: '#85899b',
    marginTop: 5,
  },
  cancelText: {
    color: '#6257e8',
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    elevation: 2,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#34384d',
    marginTop: 18,
    marginBottom: 9,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7ef',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 13,
    fontSize: 15,
    color: '#25283b',
    backgroundColor: '#fff',
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: '#e2e3ed',
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 9,
    backgroundColor: '#fff',
  },
  selectedCategory: {
    backgroundColor: '#6257e8',
    borderColor: '#6257e8',
  },
  categoryText: {
    color: '#62677a',
    fontSize: 12,
    fontWeight: '600',
  },
  selectedCategoryText: {
    color: '#fff',
  },
  descriptionInput: {
    minHeight: 105,
  },
  characterCount: {
    color: '#999',
    textAlign: 'right',
    fontSize: 11,
    marginTop: 5,
  },
  uploadBox: {
    borderWidth: 1,
    borderColor: '#c9c5f8',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#faf9ff',
  },
  uploadIcon: {
    fontSize: 28,
    color: '#6257e8',
    marginBottom: 5,
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6257e8',
  },
  uploadHint: {
    color: '#9295a6',
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center',
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f5f5fb',
    padding: 12,
    borderRadius: 9,
    marginTop: 10,
  },
  receiptInfo: {
    flex: 1,
    marginRight: 10,
  },
  receiptName: {
    color: '#34384d',
    fontSize: 13,
    fontWeight: '600',
  },
  receiptType: {
    color: '#999',
    fontSize: 11,
    marginTop: 3,
  },
  removeText: {
    color: '#dc4545',
    fontWeight: '700',
    fontSize: 12,
  },
  submitButton: {
    backgroundColor: '#6257e8',
    borderRadius: 11,
    padding: 16,
    alignItems: 'center',
    marginTop: 25,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
  },
  footerNote: {
    textAlign: 'center',
    color: '#9295a6',
    fontSize: 12,
    marginTop: 17,
    lineHeight: 18,
  },
});
