
const Patient = require("../models/Patient");
const Settings = require("../models/Settings");

// CONSISTENT QUEUE ORDER
const getQueueInDisplayOrder = async () => {
  const [serving, waiting, done] = await Promise.all([
    Patient.find({ status: "serving" }).sort({
      startedAt: 1,
      createdAt: 1,
    }),

    Patient.find({ status: "waiting" }).sort({
      isEmergency: -1,
      createdAt: 1,
    }),

    Patient.find({ status: "done" }).sort({
      updatedAt: -1,
    }),
  ]);

  return [...serving, ...waiting, ...done];
};

// RECALCULATE WAITING TIMES
const calculateEstimatedTimes = async () => {
  const servingPatient = await Patient.findOne({
    status: "serving",
  }).sort({ startedAt: 1 });

  let cumulativeTime = servingPatient
    ? Number(servingPatient.remainingTime || 0)
    : 0;

  const waitingPatients = await Patient.find({
    status: "waiting",
  }).sort({
    isEmergency: -1,
    createdAt: 1,
  });

  const updates = [];

  for (const patient of waitingPatients) {
    cumulativeTime += Number(patient.consultationTime || 0);

    if (patient.estimatedTime !== cumulativeTime) {
      updates.push({
        updateOne: {
          filter: { _id: patient._id },
          update: { $set: { estimatedTime: cumulativeTime } },
        },
      });
    }
  }

  if (updates.length > 0) {
    await Patient.bulkWrite(updates);
  }
};

// REFRESH QUEUE AND TIMER FROM SERVER TIME
const refreshQueueState = async () => {
  const servingPatient = await Patient.findOne({
    status: "serving",
  }).sort({ startedAt: 1 });

  let timerChanged = false;

  if (servingPatient && servingPatient.startedAt) {
    const elapsedMinutes = Math.floor(
      (Date.now() - new Date(servingPatient.startedAt).getTime()) /
        60000
    );

    const remainingTime = Math.max(
      0,
      Number(servingPatient.consultationTime || 0) - elapsedMinutes
    );

    if (servingPatient.remainingTime !== remainingTime) {
      servingPatient.remainingTime = remainingTime;
      await servingPatient.save();
      timerChanged = true;
    }
  }

  await calculateEstimatedTimes();

  return timerChanged;
};

// GET UPDATED QUEUE
const emitQueueUpdate = async (io) => {
  const patients = await getQueueInDisplayOrder();

  io.emit("queueUpdated", patients);

  return patients;
};

// ADD PATIENT
exports.addPatient = async (req, res) => {
  try {
    const {
      name,
      age,
      phone,
      consultationTime,
      isEmergency,
    } = req.body;

    const cleanName = String(name || "").trim();
    const cleanPhone = String(phone || "").trim();
    const parsedAge = Number(age);
    const parsedConsultationTime = Number(consultationTime);

    if (
      !cleanName ||
      !cleanPhone ||
      !Number.isInteger(parsedAge) ||
      parsedAge < 0 ||
      parsedAge > 130 ||
      !Number.isFinite(parsedConsultationTime) ||
      parsedConsultationTime < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid name, age, phone number, and consultation time.",
      });
    }

    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create({});
    }

    const tokenValue = settings.nextTokenNumber || 1;

    settings.nextTokenNumber = tokenValue + 1;
    await settings.save();

    const emergency = isEmergency === true;

    const patient = await Patient.create({
      tokenNumber: emergency
        ? `E-${tokenValue}`
        : String(tokenValue),

      name: cleanName,
      age: parsedAge,
      phone: cleanPhone,
      consultationTime: parsedConsultationTime,
      remainingTime: 0,
      estimatedTime: 0,
      isEmergency: emergency,
      status: "waiting",
    });

    await refreshQueueState();

    const patients = await emitQueueUpdate(req.io);

    res.status(201).json({
      success: true,
      patient,
      patients,
    });
  } catch (error) {
    console.error("ADD PATIENT ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET ALL PATIENTS
exports.getPatients = async (req, res) => {
  try {
    await refreshQueueState();

    const patients = await getQueueInDisplayOrder();

    res.status(200).json({
      success: true,
      patients,
    });
  } catch (error) {
    console.error("GET PATIENTS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CALL NEXT PATIENT
exports.callNextPatient = async (req, res) => {
  try {
    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create({});
    }

    // COMPLETE THE CURRENT PATIENT
    const currentServing = await Patient.findOne({
      status: "serving",
    }).sort({ startedAt: 1 });

    if (currentServing) {
      currentServing.status = "done";
      currentServing.remainingTime = 0;

      await currentServing.save();

      settings.totalServedToday =
        (settings.totalServedToday || 0) + 1;
    }

    // FIND NEXT PATIENT: EMERGENCY FIRST
    const nextPatient = await Patient.findOne({
      status: "waiting",
    }).sort({
      isEmergency: -1,
      createdAt: 1,
    });

    if (!nextPatient) {
      settings.currentToken = "Queue Empty";

      await settings.save();

      await refreshQueueState();

      const patients = await emitQueueUpdate(req.io);

      return res.status(200).json({
        success: true,
        message: "Queue Empty",
        patients,
      });
    }

    // START SERVING
    nextPatient.status = "serving";
    nextPatient.startedAt = new Date();
    nextPatient.remainingTime = nextPatient.consultationTime;
    nextPatient.estimatedTime = 0;

    await nextPatient.save();

    settings.currentToken = nextPatient.tokenNumber;

    await settings.save();

    await refreshQueueState();

    const patients = await emitQueueUpdate(req.io);

    res.status(200).json({
      success: true,
      currentPatient: nextPatient,
      patients,
    });
  } catch (error) {
    console.error("CALL NEXT ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CLEAR COMPLETED PATIENTS
exports.clearCompletedPatients = async (req, res) => {
  try {
    await Patient.deleteMany({
      status: "done",
    });

    await refreshQueueState();

    const patients = await emitQueueUpdate(req.io);

    res.status(200).json({
      success: true,
      message: "Completed patients cleared",
      patients,
    });
  } catch (error) {
    console.error("CLEAR COMPLETED ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// EXPORT TIMER REFRESH FOR SERVER
exports.refreshQueueState = refreshQueueState;
