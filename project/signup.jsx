import { useState } from "react";
import "./Login.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

function Signup({ onBackToLogin }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    otp: "",
  });

  const [countryCode, setCountryCode] = useState("+91");
  const [message, setMessage] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  const getFullPhoneNumber = () => {
    const phoneNumber = formData.phoneNumber.trim();

    if (phoneNumber.startsWith("+")) {
      return phoneNumber.replace(/\s/g, "");
    }

    return `${countryCode}${phoneNumber.replace(/\D/g, "")}`;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));

    if (["email", "phoneNumber"].includes(name)) {
      setOtpSent(false);
    }
  };

  const handleSendOtp = async () => {
    if (!formData.email || !formData.phoneNumber) {
      setMessage("Enter email and phone number before requesting OTP.");
      return;
    }

    const fullPhoneNumber = getFullPhoneNumber();

    if (!/^\+\d{8,15}$/.test(fullPhoneNumber)) {
      setMessage("Enter a valid phone number.");
      return;
    }

    try {
      setIsSendingOtp(true);
      setMessage("Sending OTP...");

      const response = await fetch(`${API_URL}/signup/send-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email,
          phoneNumber: fullPhoneNumber,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message);
        setOtpSent(false);
        return;
      }

      setMessage("OTP sent to your email and phone.");
      setOtpSent(true);
    } catch {
      setOtpSent(false);
      setMessage("Cannot send OTP. Check SMS/email setup and backend server.");
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    if (!otpSent) {
      setMessage("Please request OTP before signing up.");
      return;
    }

    const response = await fetch(`${API_URL}/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: formData.name,
        email: formData.email,
        phoneNumber: getFullPhoneNumber(),
        password: formData.password,
        otp: formData.otp,
      }),
    });

    const data = await response.json();

    setMessage(data.message);

    if (response.ok) {
      setTimeout(() => {
        onBackToLogin();
      }, 800);
    }
  };

  return (
    <div className="page">
      <div className="login-container">
        <div className="login-info">
          <h1>MediNear</h1>
          <p>Create your account to find nearby hospitals and specialists.</p>
        </div>

        <div className="login-box">
          <h2>Sign Up</h2>
          <p className="subtitle">Create your MediNear account</p>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Full Name</label>
              <input
                type="text"
                name="name"
                placeholder="Enter your full name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Email</label>
              <input
                type="email"
                name="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Phone Number</label>
              <div className="phone-input-row">
                <select value={countryCode} onChange={(event) => setCountryCode(event.target.value)}>
                  <option value="+91">India +91</option>
                  <option value="+1">USA +1</option>
                  <option value="+44">UK +44</option>
                  <option value="+971">UAE +971</option>
                </select>
                <input
                  type="tel"
                  name="phoneNumber"
                  placeholder="Enter phone number"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label>Password</label>
              <input
                type="password"
                name="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Confirm Password</label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            <div className="otp-row">
              <div className="input-group">
                <label>OTP</label>
                <input
                  type="text"
                  name="otp"
                  placeholder="Enter OTP"
                  value={formData.otp}
                  onChange={handleChange}
                  required
                />
              </div>

              <button
                type="button"
                className="otp-btn"
                disabled={isSendingOtp}
                onClick={handleSendOtp}
              >
                {isSendingOtp ? "Sending..." : otpSent ? "Resend OTP" : "Send OTP"}
              </button>
            </div>

            {message && <p className="message">{message}</p>}

            <button type="submit" className="login-btn">
              Sign Up
            </button>
          </form>

          <p className="register-text">
            Already have an account?{" "}
            <button type="button" className="link-btn" onClick={onBackToLogin}>
              Login
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Signup;
