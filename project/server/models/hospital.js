import mongoose from "mongoose";

const hospitalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    category: { type: String, required: true },
    contactNumber: { type: String, required: true },
    websiteUrl: { type: String },
    googleMapLink: { type: String },
    status: { type: String, enum: ["Approved", "Pending", "Blocked"], default: "Approved" },
  },
  { timestamps: true }
);

const Hospital = mongoose.model("Hospital", hospitalSchema);

export default Hospital;
