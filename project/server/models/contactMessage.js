import mongoose from "mongoose";

const contactMessageSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
    },
    businessEmail: {
      type: String,
      required: true,
    },
    serviceType: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

const ContactMessage = mongoose.model("ContactMessage", contactMessageSchema);
export default ContactMessage;