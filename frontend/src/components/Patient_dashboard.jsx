
import { useEffect, useState } from "react";
import API from "../api";
import socket from "../socket";

function Patient_dashboard({ onBack }) {
  const [patients, setPatients] = useState([]);
  const [connected, setConnected] = useState(socket.connected);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // FETCH PATIENTS
  const fetchPatients = async () => {
    try {
      const res = await API.get("/patient/all");

      const allPatients = res.data.patients || [];

      setPatients(allPatients);
      setError("");
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to load the live queue. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // SOCKET CONNECTION AND LIVE UPDATES
  useEffect(() => {
    const handleConnect = () => {
      setConnected(true);
      fetchPatients();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleQueueUpdate = () => {
      fetchPatients();
    };

    const handleSettingsUpdate = () => {
      fetchPatients();
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("queueUpdated", handleQueueUpdate);
    socket.on("settingsUpdated", handleSettingsUpdate);

    setConnected(socket.connected);

    // Initial fetch
    fetchPatients();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("queueUpdated", handleQueueUpdate);
      socket.off("settingsUpdated", handleSettingsUpdate);
    };
  }, []);

  // CURRENT SERVING PATIENT
  const currentPatient =
    patients.find((patient) => patient.status === "serving") || null;

  // WAITING PATIENTS
  const upcomingPatients = patients.filter(
    (patient) => patient.status === "waiting"
  );

  // AVERAGE CONSULTATION TIME
  const avgTime =
    upcomingPatients.length > 0
      ? Math.round(
          upcomingPatients.reduce(
            (total, patient) =>
              total + Number(patient.consultationTime || 0),
            0
          ) / upcomingPatients.length
        )
      : "--";

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-900 via-sky-950 to-slate-800 flex items-center justify-center px-4 md:px-6 py-4">

      <div className="w-full max-w-7xl flex flex-col">

        {/* HEADER */}
        <div className="text-center mb-4 md:mb-6">

          <button
            type="button"
            onClick={onBack}
            className="mb-5 rounded-full border border-white/30 px-4 py-2 text-sm font-bold text-white hover:bg-white/10"
          >
            ← Change view
          </button>

          <p className="text-3xl md:text-5xl font-extrabold bg-gradient-to-r from-sky-300 to-yellow-200 bg-clip-text text-transparent">
            SyncX
          </p>

          <div className="flex items-center justify-center gap-3 mt-4">

            <div
              className={`w-4 h-4 rounded-full ${
                connected
                  ? "bg-green-400 shadow-green-400 shadow-lg"
                  : "bg-red-500 shadow-red-500 shadow-lg"
              }`}
            />

            <p className="text-white font-semibold">
              {connected
                ? "Reception Connected"
                : "Reception Offline"}
            </p>

          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-4 rounded-xl border border-red-300/50 bg-red-950/50 px-4 py-3 text-center font-medium text-red-100">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-white text-xl py-20">
            Loading live queue...
          </div>
        ) : (

          <div className="flex flex-col xl:flex-row gap-4">

            {/* NOW SERVING */}
            <div className="w-full xl:w-[60%] rounded-[2rem] bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl p-5 md:p-8 flex flex-col justify-center">

              <h1 className="text-center text-slate-300 text-lg md:text-2xl font-bold tracking-[0.2rem] uppercase">
                Now Serving
              </h1>

              <div className="mt-4 rounded-[1.8rem] bg-gradient-to-r from-sky-300 to-yellow-200 py-8 shadow-2xl">

                <h1 className="text-center text-[5rem] md:text-[8rem] xl:text-[15rem] font-extrabold text-slate-800 leading-none">
                  {currentPatient
                    ? currentPatient.tokenNumber
                    : "--"}
                </h1>

                <h1 className="text-2xl text-slate-800 text-center font-bold mt-8">
                  Remaining Time:
                  <span>
                    {currentPatient
                      ? ` ${currentPatient.remainingTime} mins`
                      : " -- mins"}
                  </span>
                </h1>

                {currentPatient?.isEmergency && (
                  <div className="flex justify-center mt-5">
                    <div className="bg-red-500 text-white px-6 py-2 rounded-full font-bold animate-pulse shadow-xl">
                      🚨 Emergency Case
                    </div>
                  </div>
                )}

              </div>
            </div>

            {/* RIGHT SIDE */}
            <div className="w-full xl:w-[40%] flex flex-col gap-4">

              {/* UPCOMING QUEUE */}
              <div className="rounded-[2rem] bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl p-5 md:p-6">

                <h1 className="text-white text-xl md:text-2xl font-bold mb-5 text-center">
                  Upcoming Queue
                </h1>

                <div className="flex flex-col gap-4 max-h-[500px] overflow-y-auto">

                  {upcomingPatients.length > 0 ? (
                    upcomingPatients.map((patient) => (

                      <div
                        key={patient._id}
                        className="rounded-3xl bg-gradient-to-r from-sky-300 to-yellow-200 p-4 flex items-center justify-between shadow-xl"
                      >

                        <div>
                          <h1 className="text-3xl font-extrabold text-slate-800">
                            Token {patient.tokenNumber}
                          </h1>

                          <p className="text-slate-700 font-semibold mt-1">
                            {patient.name}
                          </p>

                          {patient.isEmergency && (
                            <p className="text-red-600 font-bold mt-1">
                              🚨 Emergency
                            </p>
                          )}
                        </div>

                        <div className="text-right">
                          <h1 className="text-2xl font-bold text-slate-800">
                            ~{patient.estimatedTime || 0} mins
                          </h1>

                          <p className="text-slate-700 text-sm">
                            Estimated
                          </p>
                        </div>

                      </div>

                    ))
                  ) : (
                    <div className="text-center text-slate-300 py-10">
                      No Waiting Patients
                    </div>
                  )}

                </div>
              </div>

              {/* AVERAGE TIME */}
              <div className="rounded-[2rem] bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl p-5 md:p-6">

                <h1 className="text-white text-xl md:text-2xl font-bold text-center">
                  Average Consultation Time
                </h1>

                <h1 className="text-[3rem] md:text-[4rem] font-extrabold text-center mt-3 bg-gradient-to-r from-sky-300 to-yellow-200 bg-clip-text text-transparent">
                  {avgTime} mins
                </h1>

              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default Patient_dashboard;
