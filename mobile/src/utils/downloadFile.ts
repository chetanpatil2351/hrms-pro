
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { API_BASE_URL, getAccessToken } from '../services/api';

export async function downloadFile(
  endpoint: string,
  fallbackFileName: string
): Promise<void> {
  try {
    const token = await getAccessToken();

    if (!token) {
      throw new Error('Authentication token not found');
    }

    const directory = FileSystem.documentDirectory;

    if (!directory) {
      throw new Error('Document directory is unavailable');
    }

    const baseUrl = API_BASE_URL.replace(/\/$/, '');
    const path = endpoint.replace(/^\//, '');
    const fileUrl = `${baseUrl}/${path}`;

    const safeFileName = fallbackFileName.replace(/[<>:"/\\|?*]/g, '_');
    const destination = `${directory}${safeFileName}`;

    const result = await FileSystem.downloadAsync(
      fileUrl,
      destination,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (result.status < 200 || result.status >= 300) {
      throw new Error(`Download failed with status ${result.status}`);
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(result.uri);
    } else {
      Alert.alert('Download complete', `File saved to ${result.uri}`);
    }
  } catch (error) {
    console.error('File download failed:', error);
    Alert.alert(
      'Download failed',
      error instanceof Error ? error.message : 'Unable to download file'
    );
    throw error;
  }
}
