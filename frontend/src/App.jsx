import { useState } from "react";
import PatientDashboard from "./components/Patient_dashboard";
import ReceptionDashboard from "./components/Reception_dashboard";

function RolePicker({ onSelect }) {
  return <main className="min-h-screen bg-gradient-to-br from-slate-950 via-sky-950 to-slate-900 px-5 py-10 text-white"><div className="mx-auto flex min-h-[80vh] max-w-5xl flex-col items-center justify-center"><p className="mb-3 text-sm font-bold uppercase tracking-[0.35em] text-sky-300">Queue management</p><h1 className="text-center text-5xl font-black tracking-tight sm:text-7xl">SyncX</h1><p className="mt-5 max-w-xl text-center text-lg leading-relaxed text-slate-300">Choose how you would like to use the live clinic queue.</p><div className="mt-12 grid w-full max-w-3xl gap-5 md:grid-cols-2"><button type="button" onClick={() => onSelect("patient")} className="group rounded-3xl border border-sky-300/30 bg-sky-400/10 p-8 text-left shadow-2xl transition hover:-translate-y-1 hover:bg-sky-400/20 focus:outline-none focus:ring-4 focus:ring-sky-300/50"><span className="text-5xl" aria-hidden="true">🩺</span><h2 className="mt-6 text-3xl font-extrabold">Patient display</h2><p className="mt-3 text-slate-300">View the token being served, queue order, and estimated wait times.</p><span className="mt-6 inline-block font-bold text-sky-300 group-hover:text-white">Open patient screen →</span></button><button type="button" onClick={() => onSelect("reception")} className="group rounded-3xl border border-amber-200/30 bg-amber-200/10 p-8 text-left shadow-2xl transition hover:-translate-y-1 hover:bg-amber-200/20 focus:outline-none focus:ring-4 focus:ring-amber-200/50"><span className="text-5xl" aria-hidden="true">📋</span><h2 className="mt-6 text-3xl font-extrabold">Reception desk</h2><p className="mt-3 text-slate-300">Register patients, call the next token, and manage the queue.</p><span className="mt-6 inline-block font-bold text-amber-200 group-hover:text-white">Open reception desk →</span></button></div></div></main>;
}

function App() {
  const [role, setRole] = useState(null);
  if (role === "patient") return <PatientDashboard onBack={() => setRole(null)} />;
  if (role === "reception") return <ReceptionDashboard onBack={() => setRole(null)} />;
  return <RolePicker onSelect={setRole} />;
}

export default App;
