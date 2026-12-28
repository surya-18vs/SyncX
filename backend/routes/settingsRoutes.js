const express = require("express");
const Settings = require("../models/Settings");

const router = express.Router();

const getSettings = async () => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({
      clinicName: "SyncX Clinic",
      averageConsultationTime: 15,
    });
  }
  return settings;
};

router.get("/", async (_req, res) => {
  try {
    res.json({ success: true, settings: await getSettings() });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/", async (req, res) => {
  try {
    const clinicName = String(req.body.clinicName || "").trim();
    const averageConsultationTime = Number(req.body.averageConsultationTime);
    if (!clinicName || !Number.isFinite(averageConsultationTime) || averageConsultationTime < 1) {
      return res.status(400).json({ success: false, message: "Provide a clinic name and a consultation time greater than zero." });
    }
    const settings = await getSettings();
    settings.clinicName = clinicName;
    settings.averageConsultationTime = averageConsultationTime;
    await settings.save();
    req.io.emit("settingsUpdated", settings);
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
