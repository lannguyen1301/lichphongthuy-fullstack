import { BrowserRouter } from "react-router-dom";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import { ThemeProvider } from "@/hooks/useThemeContext.jsx";
import { AuthProvider } from "@/hooks/useAuth.jsx";
import AppRoutes from "@/routes/AppRoutes.jsx";

export function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

export default App;
