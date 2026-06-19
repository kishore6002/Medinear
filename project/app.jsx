import { useState } from "react";
import AdminLogin from "./AdminLogin";
import ForgotPassword from "./ForgotPassword";
import Login from "./Login";
import Signup from "./Signup";
import AdminDashboard from "./AdminDashboard";
import DoctorAuth from "./DoctorAuth";
import DoctorDashboard from "./DoctorDashboard";
import UserDashboard from "./UserDashboard";

function App() {
  const [page, setPage] = useState("login");
  const [currentUser, setCurrentUser] = useState(null);
  const [currentDoctor, setCurrentDoctor] = useState(null);

  const handleUserLogin = (user) => {
    setCurrentUser(user);
    setPage("dashboard");
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentDoctor(null);
    setPage("login");
  };

  const handleDoctorLogin = (doctor) => {
    setCurrentDoctor(doctor);
    setPage("doctor-dashboard");
  };

  if (page === "signup") {
    return <Signup onBackToLogin={() => setPage("login")} />;
  }

  if (page === "forgot-password") {
    return <ForgotPassword onBackToLogin={() => setPage("login")} />;
  }

  if (page === "admin-login") {
    return <AdminLogin onShowUserLogin={() => setPage("login")} onAdminLoginSuccess={() => setPage("admin-dashboard")} />;
  }

  if (page === "dashboard") {
    return <UserDashboard user={currentUser} onLogout={handleLogout} />;
  }

  if (page === "admin-dashboard") {
    return <AdminDashboard onLogout={handleLogout} />;
  }

  if (page === "doctor-login") {
    return <DoctorAuth mode="login" onBackToLogin={() => setPage("login")} onShowSignup={() => setPage("doctor-signup")} onDoctorLogin={handleDoctorLogin} />;
  }

  if (page === "doctor-signup") {
    return <DoctorAuth mode="signup" onBackToLogin={() => setPage("login")} onShowLogin={() => setPage("doctor-login")} />;
  }

  if (page === "doctor-dashboard") {
    return <DoctorDashboard doctor={currentDoctor} onLogout={handleLogout} />;
  }

  return (
    <Login
      onShowAdminLogin={() => setPage("admin-login")}
      onShowDoctorLogin={() => setPage("doctor-login")}
      onShowSignup={() => setPage("signup")}
      onShowForgotPassword={() => setPage("forgot-password")}
      onLoginSuccess={handleUserLogin}
    />
  );
}

export default App;
