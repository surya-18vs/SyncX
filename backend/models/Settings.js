const mongoose = require("mongoose");

const settingsSchema = new mongoose.Schema(
  {
    clinicName: {
      type: String,
      default: "SyncX Clinic",
    },

    averageConsultationTime: {
      type: Number,
      default: 15,
      min: 1,
    },

    nextTokenNumber: {
      type: Number,
      default: 1,
      min: 1,
    },

    currentToken: {
      type: String,
      default: "--",
    },

    totalServedToday: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "Settings",
  settingsSchema
);
