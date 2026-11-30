import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

/**
 * Downloads a file from a given endpoint URL and saves it locally.
 * After download, attempts to share/open the file via Expo Sharing.
 * @param url Remote URL (relative to API base) to download.
 * @param fallbackFileName Name for the saved file if content‑disposition not provided.
 */
export async function downloadFile(url: string, fallbackFileName: string): Promise<void> {
  try {
    const destUri = `${(FileSystem as any).documentDirectory ?? ''}${fallbackFileName}`;
    const { uri } = await FileSystem.downloadAsync(url, destUri);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    } else {
      Alert.alert('Download complete', `File saved to ${uri}`);
    }
  } catch (e) {
    console.error('File download failed', e);
    Alert.alert('Error', 'Failed to download file');
  }
}
