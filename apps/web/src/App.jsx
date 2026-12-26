import { Provider as ReduxProvider } from "react-redux";
import { PersistGate } from "redux-persist/lib/integration/react.js";
import { BrowserRouter } from "react-router-dom";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { ThemeProvider } from "@/hooks/useThemeContext.jsx";
import { AuthProvider } from "@/hooks/useAuth.jsx";
import AppRoutes from "@/routes/AppRoutes.jsx";
import { getAppPersistor, getAppStore } from "@/store/index.js";

function MaybePersistGate({ persistor, children }) {
  if (!persistor || !PersistGate) {
    return children;
  }
  return (
    <PersistGate
      loading={<PageLoader label="Đang khôi phục phiên Bản mệnh..." />}
      persistor={persistor}
    >
      {children}
    </PersistGate>
  );
}

export function App() {
  const store = getAppStore();
  const persistor = getAppPersistor();

  return (
    <AppErrorBoundary>
      <ReduxProvider store={store}>
        <MaybePersistGate persistor={persistor}>
          <ThemeProvider>
            <AuthProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </AuthProvider>
          </ThemeProvider>
        </MaybePersistGate>
      </ReduxProvider>
    </AppErrorBoundary>
  );
}

export default App;
