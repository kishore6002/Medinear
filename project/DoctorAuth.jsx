import { useState, useEffect } from "react";
import "../src/Login.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

const doctorInitialForm = {
  fullName: "",
  email: "",
  phoneNumber: "",
  password: "",
  specialization: "Dentist",
  qualification: "",
  experienceYears: "",
  hospitalName: "",
  city: "",
  doctorLocation: "",
  googleMapLink: "",
  consultationFee: "",
  availableDays: "",
  availableTime: "",
  licenseNumber: "",
  licenseDocument: null,
};

const categories = [
  "Dentist",
  "Skin Doctor",
  "Eye Doctor",
  "Cardiologist",
  "General Physician",
  "Child Specialist",
  "ENT Specialist",
  "Orthopedic Doctor",
];

function DoctorAuth({ mode, onBackToLogin, onShowSignup, onShowLogin, onDoctorLogin }) {
  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState(doctorInitialForm);
  const [message, setMessage] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState(null);

  const verifyLicenseDocument = async (name, licenseNum, document) => {
    if (!name || !licenseNum || !document) return;
    setVerifying(true);
    setVerificationStatus(null);
    try {
      const response = await fetch(`${API_URL}/doctor/verify-document`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: name,
          licenseNumber: licenseNum,
          licenseDocument: document,
        }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setVerificationStatus({ status: data.status, details: data.details });
      } else {
        setVerificationStatus({ status: "Error", details: data.message || "Verification failed." });
      }
    } catch {
      setVerificationStatus({ status: "Error", details: "Unable to reach verification server." });
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (signupData.fullName && signupData.licenseNumber && signupData.licenseDocument) {
        verifyLicenseDocument(signupData.fullName, signupData.licenseNumber, signupData.licenseDocument);
      } else {
        setVerificationStatus(null);
      }
    }, 500);

    return () => clearTimeout(delayDebounce);
  }, [signupData.fullName, signupData.licenseNumber, signupData.licenseDocument]);

  const handleLoginChange = (event) => {
    const { name, value } = event.target;
    setLoginData((data) => ({ ...data, [name]: value }));
  };

  const handleSignupChange = (event) => {
    const { name, value } = event.target;
    setSignupData((data) => ({ ...data, [name]: value }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setSignupData((data) => ({
        ...data,
        licenseDocument: {
          fileName: file.name,
          fileType: file.type,
          dataUrl: reader.result,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleLogin = async (event) => {
    event.preventDefault();

    const response = await fetch(`${API_URL}/doctor/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loginData),
    });
    const data = await response.json();

    setMessage(data.message);

    if (response.ok) {
      onDoctorLogin(data.doctor);
    }
  };

  const handleSignup = async (event) => {
    event.preventDefault();

    const response = await fetch(`${API_URL}/doctor/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(signupData),
    });
    const data = await response.json();

    setMessage(data.message);

    if (response.ok) {
      setSignupData(doctorInitialForm);
      setTimeout(onShowLogin, 800);
    }
  };

  if (mode === "signup") {
    return (
      <div className="page">
        <div className="login-container">
          <div className="login-info">
            <h1>MediNear</h1>
            <p>Register your doctor profile and share your license details for approval.</p>
          </div>

          <div className="login-box">
            <h2>Doctor Signup</h2>
            <p className="subtitle">Create your doctor account</p>

            <form onSubmit={handleSignup}>
              <div className="input-group"><label>Full Name</label><input name="fullName" value={signupData.fullName} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>Email</label><input type="email" name="email" value={signupData.email} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>Phone Number</label><input name="phoneNumber" value={signupData.phoneNumber} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>Password</label><input type="password" name="password" value={signupData.password} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>Specialization</label><select name="specialization" value={signupData.specialization} onChange={handleSignupChange}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
              <div className="input-group"><label>Qualification</label><input name="qualification" value={signupData.qualification} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>Experience Years</label><input type="number" name="experienceYears" value={signupData.experienceYears} onChange={handleSignupChange} /></div>
              <div className="input-group"><label>Hospital Name</label><input name="hospitalName" value={signupData.hospitalName} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>City</label><input name="city" value={signupData.city} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>Doctor Location</label><input name="doctorLocation" value={signupData.doctorLocation} onChange={handleSignupChange} placeholder="Clinic area or full address" /></div>
              <div className="input-group"><label>Google Map Link</label><input name="googleMapLink" value={signupData.googleMapLink} onChange={handleSignupChange} placeholder="https://maps.google.com/..." /></div>
              <div className="input-group"><label>Consultation Fee</label><input type="number" name="consultationFee" value={signupData.consultationFee} onChange={handleSignupChange} /></div>
              <div className="input-group"><label>Available Days</label><input name="availableDays" value={signupData.availableDays} onChange={handleSignupChange} placeholder="Mon - Sat" /></div>
              <div className="input-group"><label>Available Time</label><input name="availableTime" value={signupData.availableTime} onChange={handleSignupChange} placeholder="10 AM - 5 PM" /></div>
              <div className="input-group"><label>License Number</label><input name="licenseNumber" value={signupData.licenseNumber} onChange={handleSignupChange} required /></div>
              <div className="input-group"><label>License Document</label><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} /></div>

              {verifying && <p className="verification-loading">🔍 Scanning & verifying document details...</p>}
              {!verifying && verificationStatus && (
                <div className={`verification-badge ${verificationStatus.status.toLowerCase()}`}>
                  <strong>Document Verification: {verificationStatus.status}</strong>
                  <p>{verificationStatus.details}</p>
                </div>
              )}

              {message && <p className="message">{message}</p>}

              <button className="login-btn" type="submit">Create Doctor Account</button>
            </form>

            <p className="register-text">
              Already registered? <button className="link-btn" type="button" onClick={onShowLogin}>Doctor Login</button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="login-container">
        <div className="login-info">
          <h1>MediNear</h1>
          <p>Doctor access for appointments, queue and case tracking.</p>
        </div>

        <div className="login-box">
          <h2>Doctor Login</h2>
          <p className="subtitle">Sign in to your doctor dashboard</p>

          <form onSubmit={handleLogin}>
            <div className="input-group"><label>Email</label><input type="email" name="email" value={loginData.email} onChange={handleLoginChange} required /></div>
            <div className="input-group"><label>Password</label><input type="password" name="password" value={loginData.password} onChange={handleLoginChange} required /></div>

            {message && <p className="message">{message}</p>}

            <button className="login-btn" type="submit">Login as Doctor</button>
          </form>

          <p className="register-text">
            New doctor? <button className="link-btn" type="button" onClick={onShowSignup}>Create doctor account</button>
          </p>
          <p className="register-text">
            Back to <button className="link-btn" type="button" onClick={onBackToLogin}>User Login</button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default DoctorAuth;
