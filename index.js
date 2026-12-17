// Custom entry: background tasks must be defined before the app loads, because the OS can start the
// app just to run one (saved-property alerts). Then hand over to Expo Router.
import './src/features/watch/alerts';
import 'expo-router/entry';
