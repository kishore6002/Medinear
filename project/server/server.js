import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import dns from "dns";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import zlib from "zlib";
import User from "./models/user.js";
import ContactMessage from "./models/contactMessage.js";
import Hospital from "./models/hospital.js";
import Doctor from "./models/doctor.js";
import Admin from "./models/admin.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, "../../.env"), override: true });
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const app = express();
const pendingOtps = new Map();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const normalizePhoneNumber = (phoneNumber = "") => String(phoneNumber).replace(/[^\d+]/g, "");
const normalizeEmail = (email = "") => email.trim().toLowerCase();
const createOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const getSignupOtpKey = (email, phoneNumber) => `signup:${email.toLowerCase()}:${phoneNumber}`;
const appointmentsSheetPath = path.join(__dirname, "appointments.csv");

const escapeCsvValue = (value = "") => `"${String(value).replaceAll('"', '""')}"`;

export const pathSanitize = (filename) => {
  return path.basename(filename).replace(/[^a-zA-Z0-9.-]/g, "_");
};

export const extractTextFromPdfBuffer = (buffer) => {
  let text = "";
  let index = 0;
  while (index < buffer.length) {
    const streamStart = buffer.indexOf("stream", index);
    if (streamStart === -1) break;
    const streamEnd = buffer.indexOf("endstream", streamStart);
    if (streamEnd === -1) break;
    
    let dataStart = streamStart + 6;
    if (buffer[dataStart] === 0x0d) dataStart++;
    if (buffer[dataStart] === 0x0a) dataStart++;
    
    let dataEnd = streamEnd;
    if (buffer[dataEnd - 1] === 0x0a) dataEnd--;
    if (buffer[dataEnd - 1] === 0x0d) dataEnd--;
    
    const streamData = buffer.subarray(dataStart, dataEnd);
    const objHeaderStart = Math.max(0, streamStart - 200);
    const objHeader = buffer.subarray(objHeaderStart, streamStart).toString("ascii");
    const isFlateDecoded = objHeader.includes("/FlateDecode") || objHeader.includes("/Flate");
    
    let decompressed;
    if (isFlateDecoded) {
      try {
        decompressed = zlib.inflateSync(streamData);
      } catch {
        decompressed = streamData;
      }
    } else {
      decompressed = streamData;
    }
    
    const contentStr = decompressed.toString("latin1");
    let i = 0;
    while (i < contentStr.length) {
      if (contentStr[i] === "(") {
        let parenCount = 1;
        let str = "";
        i++;
        while (i < contentStr.length && parenCount > 0) {
          const char = contentStr[i];
          if (char === "(" && contentStr[i - 1] !== "\\") {
            parenCount++;
            str += char;
          } else if (char === ")" && contentStr[i - 1] !== "\\") {
            parenCount--;
            if (parenCount > 0) str += char;
          } else {
            str += char;
          }
          i++;
        }
        str = str.replace(/\\([()\\])/g, "$1");
        text += " " + str;
      } else if (contentStr[i] === "<") {
        let j = i + 1;
        while (j < contentStr.length && contentStr[j] !== ">") j++;
        if (j < contentStr.length) {
          const hex = contentStr.substring(i + 1, j).replace(/\s/g, "");
          if (/^[0-9a-fA-F]+$/.test(hex)) {
            try {
              const decoded = Buffer.from(hex, "hex").toString("utf8");
              text += " " + decoded;
            } catch {
              text += "";
            }
          }
          i = j;
        }
      }
      i++;
    }
    index = streamEnd + 9;
  }
  return text.replace(/\s+/g, " ").trim();
};

export const verifyDocumentContent = (fullName, licenseNumber, licenseDocument) => {
  if (!licenseDocument) {
    return {
      status: "Unverifiable",
      details: "No license document uploaded."
    };
  }

  const { fileName, fileType, dataUrl } = licenseDocument;
  const sanitizedFileName = pathSanitize(fileName || "");

  // 1. Enforce size limits (5MB)
  const base64Length = dataUrl.length - (dataUrl.indexOf(",") + 1);
  const sizeInBytes = (base64Length * 3) / 4;
  if (sizeInBytes > 5 * 1024 * 1024) {
    return {
      status: "Mismatched",
      details: "File size exceeds the 5MB limit."
    };
  }

  // 2. Restrict file types
  const allowedMimeTypes = ["application/pdf", "image/png", "image/jpeg", "text/plain"];
  const allowedExtensions = [".pdf", ".png", ".jpg", ".jpeg", ".txt"];
  const extension = path.extname(sanitizedFileName).toLowerCase();
  
  if (!allowedMimeTypes.includes(fileType) && !allowedExtensions.includes(extension)) {
    return {
      status: "Mismatched",
      details: `File type ${fileType || extension} is not allowed. Only PDF, TXT, and Images are supported.`
    };
  }

  // 4. Decode base64 dataUrl
  const matches = dataUrl.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
  if (!matches) {
    return {
      status: "Mismatched",
      details: "Invalid document upload data URL format."
    };
  }
  const base64Data = matches[2];
  const buffer = Buffer.from(base64Data, "base64");

  // 5. Extract text based on file type
  let extractedText = "";
  if (fileType === "application/pdf" || extension === ".pdf") {
    try {
      extractedText = extractTextFromPdfBuffer(buffer);
    } catch {
      return {
        status: "Mismatched",
        details: "Failed to parse PDF document. File may be corrupted."
      };
    }
  } else if (fileType === "text/plain" || extension === ".txt") {
    extractedText = buffer.toString("utf8");
  } else if (fileType.startsWith("image/") || [".png", ".jpg", ".jpeg"].includes(extension)) {
    extractedText = buffer.toString("latin1");
  }

  // 6. Perform matching logic
  const normalize = (str) => str.toLowerCase().replace(/[^a-z0-9]/g, "");

  const cleanLicense = normalize(licenseNumber);
  const cleanExtracted = normalize(extractedText);

  if (!cleanLicense) {
    return {
      status: "Mismatched",
      details: "License number is missing in form details."
    };
  }

  const licenseMatched = cleanExtracted.includes(cleanLicense);

  const cleanName = fullName.toLowerCase();
  const nameParts = cleanName.split(/\s+/).filter(part => part.length > 2);
  let nameMatched = false;
  if (nameParts.length > 0) {
    nameMatched = nameParts.every(part => cleanExtracted.includes(normalize(part)));
  }

  if (licenseMatched && nameMatched) {
    return {
      status: "Verified",
      details: "Document verified: Name and License Number matched."
    };
  }

  const isImage = (fileType && fileType.startsWith("image/")) || [".png", ".jpg", ".jpeg"].includes(extension);

  if (cleanExtracted.length < 10 || isImage) {
    return {
      status: "Unverifiable",
      details: "Document text could not be extracted (scanned image or empty PDF). Requires manual review."
    };
  }

  const mismatchReasons = [];
  if (!nameMatched) mismatchReasons.push("Doctor Name mismatch");
  if (!licenseMatched) mismatchReasons.push("License Number mismatch");

  return {
    status: "Mismatched",
    details: `Document mismatch: ${mismatchReasons.join(" and ")}.`
  };
};

const appendAppointmentToSheet = async (appointment) => {
  const headers = [
    "Booked At",
    "User Name",
    "User Email",
    "User Phone",
    "Hospital Name",
    "Hospital Type",
    "Hospital Address",
    "Hospital City",
    "Google Map Link",
    "Specialist",
    "Hospital Phone",
    "Website",
  ];
  const row = headers.map((header) => escapeCsvValue(appointment[header])).join(",");

  try {
    await fs.access(appointmentsSheetPath);
  } catch {
    await fs.writeFile(appointmentsSheetPath, `${headers.map(escapeCsvValue).join(",")}\n`);
  }

  await fs.appendFile(appointmentsSheetPath, `${row}\n`);
};

const getDoctorPayload = (body) => ({
  fullName: body.fullName?.trim(),
  email: normalizeEmail(body.email),
  phoneNumber: normalizePhoneNumber(body.phoneNumber),
  password: body.password,
  specialization: body.specialization?.trim(),
  qualification: body.qualification?.trim(),
  experienceYears: Number(body.experienceYears || 0),
  hospitalName: body.hospitalName?.trim(),
  city: body.city?.trim(),
  doctorLocation: body.doctorLocation?.trim(),
  googleMapLink: body.googleMapLink?.trim(),
  consultationFee: Number(body.consultationFee || 0),
  availableDays: body.availableDays?.trim(),
  availableTime: body.availableTime?.trim(),
  licenseNumber: body.licenseNumber?.trim(),
  licenseDocument: body.licenseDocument,
  verificationStatus: body.verificationStatus,
  verificationDetails: body.verificationDetails,
});

const getEnvValue = (name) => process.env[name]?.trim();

const getTwilioConfig = () => {
  const accountSid = getEnvValue("TWILIO_ACCOUNT_SID");
  const authToken = getEnvValue("TWILIO_AUTH_TOKEN");
  const fromNumber = getEnvValue("TWILIO_FROM_NUMBER") || getEnvValue("TWILIO_PHONE_NUMBER");
  const missingValues = [];

  if (!accountSid) missingValues.push("TWILIO_ACCOUNT_SID");
  if (!authToken) missingValues.push("TWILIO_AUTH_TOKEN");
  if (!fromNumber) missingValues.push("TWILIO_FROM_NUMBER or TWILIO_PHONE_NUMBER");

  if (missingValues.length > 0) {
    throw new Error(`Phone OTP is not configured. Missing ${missingValues.join(", ")} in .env.`);
  }

  if (/^ACx+$/i.test(accountSid) || /^x+$/i.test(authToken)) {
    throw new Error("Replace the placeholder Twilio Account SID and Auth Token in .env.");
  }

  if (!/^AC[a-zA-Z0-9]{32}$/.test(accountSid)) {
    throw new Error("Invalid TWILIO_ACCOUNT_SID. It must start with AC and be 34 characters long.");
  }

  if (!/^\+\d{8,15}$/.test(fromNumber)) {
    throw new Error("Invalid TWILIO_FROM_NUMBER. Use E.164 format, for example +919876543210.");
  }

  if (fromNumber === "+14155238886") {
    throw new Error(
      "TWILIO_PHONE_NUMBER is set to Twilio's WhatsApp sandbox number. Use an SMS-capable Twilio phone number for phone OTP."
    );
  }

  return { accountSid, authToken, fromNumber };
};

const sendEmailOtp = async (email, otp) => {
  try {
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.default.createTransport({
        service: "gmail",
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      });

      await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: email,
        subject: "Your MediNear signup OTP",
        text: `Your MediNear verification code is ${otp}. It expires in 10 minutes.`,
      });

      return;
    }

    if (!process.env.SENDGRID_API_KEY || !process.env.OTP_EMAIL_FROM) {
      console.log(`Signup OTP for ${email}: ${otp}`);
      return;
    }

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email }] }],
        from: { email: process.env.OTP_EMAIL_FROM },
        subject: "Your MediNear signup OTP",
        content: [
          {
            type: "text/plain",
            value: `Your MediNear verification code is ${otp}. It expires in 10 minutes.`,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error("Could not send email OTP.");
    }
  } catch (error) {
    console.error("sendEmailOtp error (falling back to console logging):", error.message);
    console.log(`Signup OTP for ${email}: ${otp}`);
  }
};

const sendPhoneOtp = async (phoneNumber, otp) => {
  try {
    const { accountSid, authToken, fromNumber } = getTwilioConfig();

    const params = new URLSearchParams({
      To: phoneNumber,
      From: fromNumber,
      Body: `Your MediNear verification code is ${otp}. It expires in 10 minutes.`,
    });

    const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.log("Twilio OTP failed:", errorText);

      let twilioError;

      try {
        twilioError = JSON.parse(errorText);
      } catch {
        twilioError = null;
      }

      const twilioMessage = twilioError?.message || errorText;
      const twilioCode = twilioError?.code ? ` (${twilioError.code})` : "";

      throw new Error(
        response.status === 401
          ? "Twilio authentication failed. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env."
          : `Twilio could not send phone OTP${twilioCode}: ${twilioMessage}`
      );
    }
  } catch (error) {
    console.error("sendPhoneOtp error (falling back to console logging):", error.message);
    console.log(`Signup OTP for ${phoneNumber}: ${otp}`);
  }
};

if (process.env.NODE_ENV !== "test") {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(async () => {
      console.log("MongoDB connected");
      try {
        const count = await Admin.countDocuments();
        if (count === 0) {
          const hashedPassword = await bcrypt.hash("admin123", 10);
          await Admin.create({
            adminId: "admin",
            password: hashedPassword,
          });
          console.log("Default admin seeded in database: admin / admin123");
        }
      } catch (error) {
        console.log("Error seeding default admin:", error);
      }
    })
    .catch((error) => {
      console.log("MongoDB connection failed:", error);
    });
}

app.post("/api/contact", async (req, res) => {
  try {
    const { companyName, businessEmail, serviceType, message } = req.body;

    if (!companyName || !businessEmail || !serviceType || !message) {
      return res.status(400).json({ message: "All contact fields are required." });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
      return res.status(400).json({ message: "Enter a valid business email." });
    }

    await ContactMessage.create({
      companyName: companyName.trim(),
      businessEmail: businessEmail.trim().toLowerCase(),
      serviceType: serviceType.trim(),
      message: message.trim(),
    });

    res.status(201).json({ message: "Contact message submitted successfully." });
  } catch (error) {
    console.log("Contact message failed:", error);
    res.status(500).json({ message: "Could not submit contact message." });
  }
});

app.get("/api/admin/stats", async (req, res) => {
  try {
    const [totalHospitals, totalUsers, totalDoctors, pendingDoctors] = await Promise.all([
      Hospital.countDocuments(),
      User.countDocuments(),
      Doctor.countDocuments(),
      Doctor.countDocuments({ status: "Pending" }),
    ]);

    res.json({ totalHospitals, totalUsers, totalDoctors, pendingDoctors });
  } catch (error) {
    console.log("Admin stats failed:", error);
    res.status(500).json({ message: "Could not load admin stats." });
  }
});

app.get("/api/hospitals", async (req, res) => {
  try {
    const { location, category } = req.query;
    const filters = {};

    if (location) {
      filters.$or = [
        { city: { $regex: location, $options: "i" } },
        { address: { $regex: location, $options: "i" } },
      ];
    }

    if (category) {
      filters.category = { $regex: category, $options: "i" };
    }

    const hospitals = await Hospital.find(filters).sort({ createdAt: -1 });
    res.json({ hospitals });
  } catch (error) {
    console.log("Load hospitals failed:", error);
    res.status(500).json({ message: "Could not load hospitals." });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const { location, category, type = "both" } = req.query;
    const shouldSearchHospitals = type === "both" || type === "hospitals";
    const shouldSearchDoctors = type === "both" || type === "doctors";
    const hospitalFilters = { status: "Approved" };
    const doctorFilters = { status: "Approved" };

    if (location) {
      hospitalFilters.$or = [
        { city: { $regex: location, $options: "i" } },
        { address: { $regex: location, $options: "i" } },
      ];
      doctorFilters.$or = [
        { city: { $regex: location, $options: "i" } },
        { doctorLocation: { $regex: location, $options: "i" } },
      ];
    }

    if (category) {
      hospitalFilters.category = { $regex: category, $options: "i" };
      doctorFilters.specialization = { $regex: category, $options: "i" };
    }

    const [hospitals, doctors] = await Promise.all([
      shouldSearchHospitals ? Hospital.find(hospitalFilters).sort({ createdAt: -1 }) : [],
      shouldSearchDoctors
        ? Doctor.find(doctorFilters)
            .select("-password -licenseDocument")
            .sort({ createdAt: -1 })
        : [],
    ]);

    res.json({ hospitals, doctors });
  } catch (error) {
    console.log("Combined search failed:", error);
    res.status(500).json({ message: "Could not search doctors and hospitals." });
  }
});

app.post("/api/appointments", async (req, res) => {
  try {
    const { user, hospital } = req.body;

    if (!user?.name || !user?.email || !hospital?.name) {
      return res.status(400).json({ message: "User and hospital details are required." });
    }

    await appendAppointmentToSheet({
      "Booked At": new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      "User Name": user.name,
      "User Email": user.email,
      "User Phone": user.phoneNumber || "",
      "Hospital Name": hospital.name,
      "Hospital Type": hospital.type || "",
      "Hospital Address": hospital.address || "",
      "Hospital City": hospital.city || "",
      "Google Map Link": hospital.googleMapLink || "",
      Specialist: hospital.category || "",
      "Hospital Phone": hospital.contactNumber || "",
      Website: hospital.websiteUrl || "",
    });

    await Doctor.updateMany(
      {
        hospitalName: { $regex: `^${hospital.name}$`, $options: "i" },
        specialization: { $regex: hospital.category || "", $options: "i" },
      },
      { $inc: { totalAppointments: 1, queueMembers: 1 } }
    );

    res.status(201).json({ message: "Appointment booked and saved to appointments.csv." });
  } catch (error) {
    console.log("Appointment booking failed:", error);
    res.status(500).json({ message: "Could not book appointment." });
  }
});

app.post("/api/hospitals", async (req, res) => {
  try {
    const contactNumber = normalizePhoneNumber(req.body.contactNumber);
    const hospital = await Hospital.create({
      name: req.body.name?.trim(),
      type: req.body.type?.trim(),
      address: req.body.address?.trim(),
      city: req.body.city?.trim(),
      category: req.body.category?.trim(),
      contactNumber: contactNumber || "Not available",
      websiteUrl: req.body.websiteUrl?.trim(),
      googleMapLink: req.body.googleMapLink?.trim(),
      status: req.body.status || "Approved",
    });

    res.status(201).json({ message: "Hospital added successfully.", hospital });
  } catch (error) {
    console.log("Add hospital failed:", error);
    res.status(500).json({ message: "Could not add hospital." });
  }
});

app.put("/api/hospitals/:id", async (req, res) => {
  try {
    const contactNumber = normalizePhoneNumber(req.body.contactNumber);
    const hospital = await Hospital.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name?.trim(),
        type: req.body.type?.trim(),
        address: req.body.address?.trim(),
        city: req.body.city?.trim(),
        category: req.body.category?.trim(),
        contactNumber: contactNumber || "Not available",
        websiteUrl: req.body.websiteUrl?.trim(),
        googleMapLink: req.body.googleMapLink?.trim(),
        status: req.body.status || "Approved",
      },
      { new: true, runValidators: true }
    );

    res.json({ message: "Hospital updated successfully.", hospital });
  } catch (error) {
    console.log("Update hospital failed:", error);
    res.status(500).json({ message: "Could not update hospital." });
  }
});

app.delete("/api/hospitals/:id", async (req, res) => {
  try {
    await Hospital.findByIdAndDelete(req.params.id);
    res.json({ message: "Hospital deleted successfully." });
  } catch (error) {
    console.log("Delete hospital failed:", error);
    res.status(500).json({ message: "Could not delete hospital." });
  }
});

app.get("/api/doctors", async (req, res) => {
  try {
    const doctors = await Doctor.find().sort({ createdAt: -1 });
    res.json({ doctors });
  } catch (error) {
    console.log("Load doctors failed:", error);
    res.status(500).json({ message: "Could not load doctors." });
  }
});

app.post("/api/doctors", async (req, res) => {
  try {
    const payload = getDoctorPayload(req.body);

    if (
      !payload.fullName ||
      !payload.email ||
      !payload.phoneNumber ||
      !payload.password ||
      !payload.specialization ||
      !payload.qualification ||
      !payload.hospitalName ||
      !payload.city ||
      !payload.licenseNumber
    ) {
      return res.status(400).json({ message: "All required doctor fields are needed." });
    }

    const existingDoctor = await Doctor.findOne({ email: payload.email });

    if (existingDoctor) {
      return res.status(400).json({ message: "Doctor email is already registered." });
    }

    const verification = verifyDocumentContent(payload.fullName, payload.licenseNumber, payload.licenseDocument);

    const doctor = await Doctor.create({
      ...payload,
      password: await bcrypt.hash(payload.password, 10),
      status: req.body.status || "Approved",
      verificationStatus: verification.status,
      verificationDetails: verification.details,
    });

    res.status(201).json({ message: "Doctor added successfully.", doctor });
  } catch (error) {
    console.log("Add doctor failed:", error);
    res.status(500).json({ message: "Could not add doctor." });
  }
});

app.post("/api/doctor/verify-document", async (req, res) => {
  try {
    const { fullName, licenseNumber, licenseDocument } = req.body;
    if (!fullName || !licenseNumber) {
      return res.status(400).json({
        success: false,
        message: "Full Name and License Number are required for verification."
      });
    }
    const result = verifyDocumentContent(fullName, licenseNumber, licenseDocument);
    res.json({
      success: true,
      status: result.status,
      details: result.details
    });
  } catch (error) {
    console.log("Document verification route failed:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred during document verification."
    });
  }
});

app.post("/api/doctor/signup", async (req, res) => {
  try {
    const payload = getDoctorPayload(req.body);

    if (
      !payload.fullName ||
      !payload.email ||
      !payload.phoneNumber ||
      !payload.password ||
      !payload.specialization ||
      !payload.qualification ||
      !payload.hospitalName ||
      !payload.city ||
      !payload.licenseNumber
    ) {
      return res.status(400).json({ message: "All required doctor fields are needed." });
    }

    const existingDoctor = await Doctor.findOne({ email: payload.email });

    if (existingDoctor) {
      return res.status(400).json({ message: "Doctor email is already registered." });
    }

    const verification = verifyDocumentContent(payload.fullName, payload.licenseNumber, payload.licenseDocument);

    const doctor = await Doctor.create({
      ...payload,
      password: await bcrypt.hash(payload.password, 10),
      status: "Pending",
      verificationStatus: verification.status,
      verificationDetails: verification.details,
    });

    res.status(201).json({
      message: "Doctor signup submitted successfully.",
      doctor: {
        id: doctor._id,
        fullName: doctor.fullName,
        email: doctor.email,
        specialization: doctor.specialization,
        hospitalName: doctor.hospitalName,
        doctorLocation: doctor.doctorLocation,
        googleMapLink: doctor.googleMapLink,
      },
    });
  } catch (error) {
    console.log("Doctor signup failed:", error);
    res.status(500).json({ message: "Doctor signup failed." });
  }
});

app.put("/api/doctors/:id", async (req, res) => {
  try {
    const payload = getDoctorPayload(req.body);
    const updatePayload = { ...payload, status: req.body.status || "Approved" };

    if (!payload.password) {
      delete updatePayload.password;
    } else {
      updatePayload.password = await bcrypt.hash(payload.password, 10);
    }

    const verification = verifyDocumentContent(payload.fullName, payload.licenseNumber, payload.licenseDocument);
    updatePayload.verificationStatus = verification.status;
    updatePayload.verificationDetails = verification.details;

    const doctor = await Doctor.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true,
    });

    res.json({ message: "Doctor updated successfully.", doctor });
  } catch (error) {
    console.log("Update doctor failed:", error);
    res.status(500).json({ message: "Could not update doctor." });
  }
});

app.delete("/api/doctors/:id", async (req, res) => {
  try {
    await Doctor.findByIdAndDelete(req.params.id);
    res.json({ message: "Doctor deleted successfully." });
  } catch (error) {
    console.log("Delete doctor failed:", error);
    res.status(500).json({ message: "Could not delete doctor." });
  }
});

app.post("/api/doctor/login", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const doctor = await Doctor.findOne({ email });

    if (!doctor) {
      return res.status(400).json({ message: "Invalid doctor email or password." });
    }

    const isPasswordCorrect = await bcrypt.compare(req.body.password, doctor.password);

    if (!isPasswordCorrect) {
      return res.status(400).json({ message: "Invalid doctor email or password." });
    }

    res.json({
      message: `Welcome, Dr. ${doctor.fullName}!`,
      doctor: {
        id: doctor._id,
        fullName: doctor.fullName,
        email: doctor.email,
        specialization: doctor.specialization,
        hospitalName: doctor.hospitalName,
        doctorLocation: doctor.doctorLocation,
        googleMapLink: doctor.googleMapLink,
        totalAppointments: doctor.totalAppointments,
        solvedCases: doctor.solvedCases,
        queueMembers: doctor.queueMembers,
      },
    });
  } catch (error) {
    console.log("Doctor login failed:", error);
    res.status(500).json({ message: "Doctor login failed." });
  }
});

app.post("/api/signup/send-otp", async (req, res) => {
  try {
    const { email, phoneNumber } = req.body;
    const normalizedEmail = normalizeEmail(email);
    const normalizedPhoneNumber = normalizePhoneNumber(phoneNumber);

    if (!normalizedEmail || !normalizedPhoneNumber) {
      return res.status(400).json({ message: "Email and phone number are required." });
    }

    if (!normalizedPhoneNumber.startsWith("+")) {
      return res.status(400).json({ message: "Enter phone number with country code, example: +919876543210." });
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { phoneNumber: normalizedPhoneNumber }],
    });

    if (existingUser) {
      return res.status(400).json({ message: "This email or phone number is already registered." });
    }

    const otp = createOtp();
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const otpKey = getSignupOtpKey(normalizedEmail, normalizedPhoneNumber);

    pendingOtps.set(otpKey, {
      otp,
      expiresAt,
      attempts: 0,
    });

    await Promise.all([sendEmailOtp(normalizedEmail, otp), sendPhoneOtp(normalizedPhoneNumber, otp)]);

    res.json({ message: "OTP sent to your email and phone." });
  } catch (error) {
    console.log("OTP send failed:", error);
    res.status(500).json({ message: error.message || "Could not send OTP." });
  }
});

app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, phoneNumber, password, otp } = req.body;
    const normalizedEmail = normalizeEmail(email);
    const normalizedPhoneNumber = normalizePhoneNumber(phoneNumber);

    if (!name || !normalizedEmail || !normalizedPhoneNumber || !password || !otp) {
      return res.status(400).json({ message: "All signup fields are required." });
    }

    const otpKey = getSignupOtpKey(normalizedEmail, normalizedPhoneNumber);
    const savedOtp = pendingOtps.get(otpKey);

    if (!savedOtp || savedOtp.expiresAt < Date.now()) {
      pendingOtps.delete(otpKey);
      return res.status(400).json({ message: "OTP expired. Please request a new OTP." });
    }

    if (savedOtp.attempts >= 5) {
      pendingOtps.delete(otpKey);
      return res.status(400).json({ message: "Too many wrong OTP attempts. Request a new OTP." });
    }

    if (savedOtp.otp !== otp) {
      savedOtp.attempts += 1;
      pendingOtps.set(otpKey, savedOtp);
      return res.status(400).json({ message: "Invalid OTP." });
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { phoneNumber: normalizedPhoneNumber }],
    });

    if (existingUser) {
      return res.status(400).json({ message: "This email or phone number is already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phoneNumber: normalizedPhoneNumber,
      password: hashedPassword,
    });

    pendingOtps.delete(otpKey);

    res.status(201).json({
      message: "Account created successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
      },
    });
  } catch (error) {
    console.log("Signup failed:", error);
    res.status(500).json({ message: "Signup failed." });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { identifier, email, password } = req.body;
    const loginIdentifier = (identifier || email || "").trim();
    const normalizedEmail = normalizeEmail(loginIdentifier);
    const normalizedPhoneNumber = normalizePhoneNumber(loginIdentifier);

    const user = await User.findOne({
      $or: [{ email: normalizedEmail }, { phoneNumber: normalizedPhoneNumber }],
    });

    if (!user) {
      console.log("Login failed: user not found", { identifier: loginIdentifier });
      return res.status(400).json({ message: "Invalid email/phone or password." });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      console.log("Login failed: wrong password", { userId: user._id.toString(), email: user.email });
      return res.status(400).json({ message: "Invalid email/phone or password." });
    }

    res.json({
      message: `Welcome, ${user.name}!`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
      },
    });
  } catch {
    res.status(500).json({ message: "Login failed." });
  }
});

app.post("/api/admin/login", async (req, res) => {
  try {
    const { adminId, password } = req.body;
    const admin = await Admin.findOne({ adminId });

    if (!admin) {
      return res.status(400).json({
        success: false,
        message: "Invalid admin ID or password."
      });
    }

    const isPasswordCorrect = await bcrypt.compare(password, admin.password);

    if (!isPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: "Invalid admin ID or password."
      });
    }

    res.json({
      success: true,
      message: "Welcome, Admin!"
    });
  } catch (error) {
    console.log("Admin login failed:", error);
    res.status(500).json({ message: "Admin login failed." });
  }
});

app.post("/api/forgot-password", async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = normalizeEmail(email);

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(400).json({ message: "No account found with this email." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    user.password = hashedPassword;
    await user.save();

    res.json({ message: "Password updated successfully." });
  } catch {
    res.status(500).json({ message: "Password reset failed." });
  }
});

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
