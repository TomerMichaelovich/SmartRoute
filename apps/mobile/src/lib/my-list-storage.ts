import AsyncStorage from "@react-native-async-storage/async-storage";

const MY_LIST_CODE_STORAGE_KEY = "smartroute:myListCode";

export async function getMyListCode(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(MY_LIST_CODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function setMyListCode(code: string): Promise<void> {
  try {
    await AsyncStorage.setItem(MY_LIST_CODE_STORAGE_KEY, code);
  } catch {
    // Best-effort - a blocked/full AsyncStorage just means the home widget won't work.
  }
}

export async function clearMyListCode(): Promise<void> {
  try {
    await AsyncStorage.removeItem(MY_LIST_CODE_STORAGE_KEY);
  } catch {
    // Best-effort, see setMyListCode.
  }
}

// The order the user dragged their home-screen lists into (list ids). Kept on
// the device: it's a personal view preference, even for lists shared with others.
const LIST_ORDER_STORAGE_KEY = "smartroute:listOrder";

export async function getListOrder(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(LIST_ORDER_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export async function setListOrder(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(LIST_ORDER_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Best-effort - the lists just fall back to their default order.
  }
}
