import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phoneNumber: { type: String, required: true },
    password: { type: String, required: true },
    specialization: { type: String, required: true },
    qualification: { type: String, required: true },
    experienceYears: { type: Number, default: 0 },
    hospitalName: { type: String, required: true },
    city: { type: String, required: true },
    doctorLocation: { type: String },
    googleMapLink: { type: String },
    consultationFee: { type: Number, default: 0 },
    availableDays: { type: String },
    availableTime: { type: String },
    licenseNumber: { type: String, required: true },
    licenseDocument: {
      fileName: String,
      fileType: String,
      dataUrl: String,
    },
    verificationStatus: { type: String, enum: ["Verified", "Mismatched", "Unverifiable", "Pending"], default: "Pending" },
    verificationDetails: { type: String },
    status: { type: String, enum: ["Approved", "Pending", "Blocked"], default: "Approved" },
    totalAppointments: { type: Number, default: 0 },
    solvedCases: { type: Number, default: 0 },
    queueMembers: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Doctor = mongoose.model("Doctor", doctorSchema);

export default Doctor;
