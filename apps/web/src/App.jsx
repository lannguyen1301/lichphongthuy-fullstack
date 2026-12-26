import { BrowserRouter } from "react-router-dom";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import { ThemeProvider } from "@/hooks/useThemeContext.jsx";
import AppRoutes from "@/routes/AppRoutes.jsx";

export function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

export default App;
