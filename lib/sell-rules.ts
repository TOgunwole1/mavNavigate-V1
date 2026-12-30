import AsyncStorage from '@react-native-async-storage/async-storage';

/** Whether the student has seen what can't be sold. It shows once, before their first listing. */
const STORAGE_KEY = '@mavNavigate_sellRules';

/** When it can't be read, the list shows again. */
export const hasSeenRules = () =>
  AsyncStorage.getItem(STORAGE_KEY).then(
    (saved) => saved !== null,
    () => false
  );

export const rulesSeen = () => AsyncStorage.setItem(STORAGE_KEY, 'yes').catch(() => {});

/** For when the student signs out: the next one may be someone else. */
export const forgetRules = () => AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
