
import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    ref: {
      type: String,
      required: true,
      unique: true,
    },

    // Used to prevent two bookings for the same slot
    slotKey: {
      type: String,
      default: undefined,
    },

    // Client account ID; staff-created bookings may have no owner
    ownerId: {
      type: String,
      default: null,
    },

    ownerEmail: {
      type: String,
      default: undefined,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    phone: {
      type: String,
      required: true,
    },

    date: {
      type: String,
      required: true,
    },

    time: {
      type: String,
      required: true,
    },

    mode: {
      type: String,
      enum: ["Visit", "Call", "Video"],
      default: "Visit",
    },

    note: {
      type: String,
      maxlength: 300,
      default: "",
    },

    status: {
      type: String,
      enum: ["Booked", "Cancelled", "Completed"],
      default: "Booked",
    },

    cancelledBy: {
      type: String,
      enum: ["client", "staff"],
      default: undefined,
    },

    notify: {
      whatsapp: {
        type: String,
        default: null,
      },
      at: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Only active bookings should reserve a slot.
// Cancelled bookings have slotKey set to undefined.
bookingSchema.index(
  { slotKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      slotKey: { $type: "string" },
    },
  }
);

bookingSchema.index({ date: 1, time: 1, status: 1 });
bookingSchema.index({ ownerId: 1, status: 1, date: 1 });

const Booking =
  mongoose.models.Booking ||
  mongoose.model("Booking", bookingSchema);

export default Booking;
