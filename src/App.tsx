import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Navbar from "./components/Navbar";
import LoginForm from "./components/LoginForm";
import SignupForm from "./components/SignupForm";
import Dashboard from "./components/Dashboard";
import DebateRoom from "./components/DebateRoom";
import Leaderboard from "./components/Leaderboard";
import HistoryList from "./components/HistoryList";
import NotFound from "./pages/NotFound";

import { loginUser, signupUser, getCurrentUser, logoutUser, restoreSession } from "./lib/authService";

const queryClient = new QueryClient();

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState("User");
  const [isLoading, setIsLoading] = useState(true);

  // Restore session on app startup
  useEffect(() => {
    const initSession = async () => {
      const sessionRestored = await restoreSession();
      if (sessionRestored) {
        const currentUser = getCurrentUser();
        if (currentUser) {
          setUserName(currentUser.name);
          setIsLoggedIn(true);
        }
      }
      setIsLoading(false);
    };

    initSession();
  }, []);

  const handleLogin = async (email: string, password: string) => {
    try {
      const user = await loginUser(email, password);
      setUserName(user.name);
      setIsLoggedIn(true);
    } catch (error) {
      throw error;
    }
  };

  const handleSignup = async (name: string, email: string, password: string) => {
    try {
      await signupUser(name, email, password);
      setUserName(name);
      setIsLoggedIn(true);
    } catch (error) {
      throw error;
    }
  };

  const handleLogout = () => {
    logoutUser();
    setIsLoggedIn(false);
    setUserName("User");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/20 mb-4">
            <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <div className="min-h-screen bg-background">
            <Navbar isLoggedIn={isLoggedIn} onLogout={handleLogout} />
            <Routes>
              <Route
                path="/login"
                element={
                  isLoggedIn ? (
                    <Navigate to="/dashboard" replace />
                  ) : (
                    <LoginForm onLogin={handleLogin} />
                  )
                }
              />

              <Route
                path="/signup"
                element={
                  isLoggedIn ? (
                    <Navigate to="/dashboard" replace />
                  ) : (
                    <SignupForm onSignup={handleSignup} />
                  )
                }
              />

              <Route
                path="/dashboard"
                element={
                  isLoggedIn ? (
                    <Dashboard userName={userName} />
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />

              <Route
                path="/debate/:topicId"
                element={isLoggedIn ? <DebateRoom /> : <Navigate to="/login" replace />}
              />

              <Route
                path="/leaderboard"
                element={isLoggedIn ? <Leaderboard /> : <Navigate to="/login" replace />}
              />

              <Route
                path="/history"
                element={isLoggedIn ? <HistoryList /> : <Navigate to="/login" replace />}
              />

              <Route
                path="/"
                element={<Navigate to={isLoggedIn ? "/dashboard" : "/login"} replace />}
              />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
