import { SafeAreaProvider } from 'react-native-safe-area-context';

import CampusNavigation from './src/screens/CampusNavigation';

export default function App() {
  return (
    <SafeAreaProvider>
      <CampusNavigation />
    </SafeAreaProvider>
  );
}
