interface AppConfig {
  VITE_API_URL: string;
  VITE_SOCKET_URL: string;
}

interface Window {
  APP_CONFIG: AppConfig;
}
