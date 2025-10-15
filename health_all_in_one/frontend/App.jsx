import React, { useEffect, useMemo, useState } from "react";

const fmt = (iso) => new Date(iso).toLocaleString();

export default function App() {
  const [base, setBase] = useState("http://localhost:5199"); // single backend
  const [useMock, setUseMock] = useState(true);

  const [activeView, setActiveView] = useState("home");
  const [showAuth, setShowAuth] = useState(false);

  const [doctors, setDoctors] = useState([]);
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [me, setMe] = useState(() => {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  });

  const [authMode, setAuthMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [patientName, setPatientName] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [slot, setSlot] = useState("");

  const selectedDoctor = useMemo(() => doctors.find(d => d.id === doctorId), [doctorId, doctors]);

  async function fetchJson(path, init) {
    const headers = { ...(init?.headers || {}) };
    if (token) headers["Authorization"] = `Bearer ${token}`; // for protected calls
    const res = await fetch(`${base}${path}`, { ...init, headers });
    if (!res.ok) throw new Error(await res.text());
    const ct = res.headers.get("content-type") || "";
    return ct.includes("application/json") ? res.json() : res.text();
  }

  const loadData = async () => {
    setLoading(true); setError(null);
    if (useMock) {
      await new Promise(r => setTimeout(r, 200));
      const MOCK_DOCTORS = [
        { id: "d1", name: "Dr. A. Rahman", specialty: "GP", slots: ["2025-10-16T09:00","2025-10-16T09:30","2025-10-16T10:00"] },
        { id: "d2", name: "Dr. S. Islam", specialty: "Cardiology", slots: ["2025-10-16T11:00","2025-10-16T11:30","2025-10-16T12:00"] }
      ];
      const MOCK_APPOINTMENTS = [
        { id: "a1", patientName: "Maria H.", doctorId: "d1", doctorName: "Dr. A. Rahman", time: "2025-10-16T09:00" }
      ];
      setDoctors(MOCK_DOCTORS);
      setAppts(MOCK_APPOINTMENTS);
      setDoctorId(MOCK_DOCTORS[0]?.id || "");
      setSlot(MOCK_DOCTORS[0]?.slots?.[0] || "");
      setLoading(false);
      return;
    }
    try {
      const [d, a] = await Promise.all([
        fetchJson("/api/doctors"),
        fetchJson("/api/appointments"),
      ]);
      setDoctors(d);
      setAppts(a);
      if (d?.length) setDoctorId(d[0].id);
      if (d?.[0]?.slots?.length) setSlot(d[0].slots[0]);
    } catch (e) {
      setError(e.message || "Failed to fetch data");
      setUseMock(true);
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); /* eslint-disable-next-line */ }, []);

  const createAppointment = async (ev) => {
    ev.preventDefault();
    if (!patientName || !doctorId || !slot) return;
    const payload = { patientName, doctorId, time: slot };

    if (useMock) {
      const doc = doctors.find(d => d.id === doctorId);
      const newItem = { id: `m${Date.now()}`, doctorName: doc?.name, ...payload };
      setAppts(prev => [newItem, ...prev]);
      setPatientName("");
      return;
    }
    try {
      setLoading(true); setError(null);
      const created = await fetchJson(`/api/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setAppts(prev => [created, ...prev]);
      setPatientName("");
    } catch (e) {
      setError(e.message || "Failed to create appointment");
    } finally { setLoading(false); }
  };

  const doAuth = async (ev) => {
    ev.preventDefault();
    try {
      setLoading(true); setError(null);
      if (useMock) {
        const mockUser = authMode === "login"
          ? { id: "u-demo", name: "Demo Patient", email: email || "demo@preview.local" }
          : { id: `u${Date.now()}`, name: name || "New User", email: email || "new@preview.local" };
        const mockToken = `mock.${btoa(JSON.stringify({ sub: mockUser.id, email: mockUser.email }))}.token`;
        setToken(mockToken); localStorage.setItem("token", mockToken);
        setMe(mockUser); localStorage.setItem("user", JSON.stringify(mockUser));
        setShowAuth(false);
        return;
      }
      const path = authMode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body = authMode === "login" ? { email, password } : { name, email, password };
      const result = await fetch(`${base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }).then(r=>r.json());
      const access = result.token || result.accessToken;
      const user = result.user;
      setToken(access); localStorage.setItem("token", access);
      setMe(user); localStorage.setItem("user", JSON.stringify(user));
      setShowAuth(false);
    } catch (e) {
      setError(e.message || "Auth failed");
    } finally { setLoading(false); }
  };

  const logout = () => {
    setToken(null); setMe(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <h1 className="text-xl md:text-2xl font-bold">Health Service</h1>
            <nav className="hidden md:flex items-center gap-2 text-sm">
              <button onClick={()=>setActiveView('home')} className={`px-3 py-1.5 rounded-xl ${activeView==='home'?'bg-slate-900 text-white':'hover:bg-slate-100'}`}>Home</button>
              <button onClick={()=>setActiveView('patient')} className={`px-3 py-1.5 rounded-xl ${activeView==='patient'?'bg-slate-900 text-white':'hover:bg-slate-100'}`}>Patient</button>
              <button onClick={()=>setActiveView('doctor')} className={`px-3 py-1.5 rounded-xl ${activeView==='doctor'?'bg-slate-900 text-white':'hover:bg-slate-100'}`}>Doctor</button>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <input className="hidden md:block border rounded-xl px-3 py-2 w-[240px]" value={base} onChange={e=>setBase(e.target.value)} placeholder="http://localhost:5199" />
            <button onClick={()=>{setUseMock(false); loadData();}} className="hidden md:block rounded-xl px-3 py-2 border shadow-sm hover:shadow">Connect</button>
            <button onClick={()=>{setUseMock(true); loadData();}} className="hidden md:block rounded-xl px-3 py-2 border shadow-sm hover:shadow">Use Mock</button>
            {me ? (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-sm">Hi, <b>{me.name}</b></span>
                <button onClick={logout} className="rounded-xl px-3 py-2 border">Logout</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button onClick={()=>{setAuthMode('login'); setShowAuth(true);}} className="rounded-xl px-3 py-2 border">Login</button>
                <button onClick={()=>{setAuthMode('signup'); setShowAuth(true);}} className="rounded-xl px-3 py-2 bg-black text-white">Sign up</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-6 grid gap-6">
        {activeView === 'home' && (
          <section className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl shadow p-6 flex flex-col">
              <h2 className="text-2xl font-semibold">Patient Dashboard</h2>
              <p className="text-slate-600 mt-1">Book appointments and view your upcoming visits.</p>
              <div className="mt-4 flex-1"></div>
              <button onClick={()=>setActiveView('patient')} className="self-start rounded-2xl px-4 py-2 bg-black text-white">Open Patient</button>
            </div>
            <div className="bg-white rounded-2xl shadow p-6 flex flex-col">
              <h2 className="text-2xl font-semibold">Doctor Dashboard</h2>
              <p className="text-slate-600 mt-1">See your schedule and available slots.</p>
              <div className="mt-4 flex-1"></div>
              <button onClick={()=>setActiveView('doctor')} className="self-start rounded-2xl px-4 py-2 bg-black text-white">Open Doctor</button>
            </div>
          </section>
        )}

        {activeView !== 'home' && (
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">{activeView==='patient' ? 'Patient' : 'Doctor'} — Appointments</h2>
            <button onClick={()=>setActiveView('home')} className="text-sm px-3 py-1.5 rounded-xl border">Back to Home</button>
          </div>
        )}

        {showAuth && !me && (
          <section className="bg-white rounded-2xl shadow p-5 grid gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">{authMode==='login'?'Login':'Sign up'}</h3>
              <button onClick={()=>setShowAuth(false)} className="text-sm px-3 py-1 rounded-xl border">Close</button>
            </div>
            <form onSubmit={doAuth} className="grid md:grid-cols-4 gap-3 items-end">
              {authMode === 'signup' && (
                <div className="grid gap-1 md:col-span-1">
                  <label className="text-sm">Name</label>
                  <input className="border rounded-xl px-3 py-2" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" />
                </div>
              )}
              <div className="grid gap-1 md:col-span-1">
                <label className="text-sm">Email</label>
                <input className="border rounded-xl px-3 py-2" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <div className="grid gap-1 md:col-span-1">
                <label className="text-sm">Password</label>
                <input className="border rounded-xl px-3 py-2" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <div className="md:col-span-1 flex gap-2">
                <button type="submit" disabled={loading || (authMode==='signup' && !name) || !email || !password} className="rounded-2xl px-4 py-2 bg-black text-white disabled:opacity-50">
                  {loading ? (authMode==='login' ? 'Logging in...' : 'Signing up...') : (authMode==='login' ? 'Login' : 'Sign up')}
                </button>
                <button type="button" onClick={()=>setAuthMode(authMode==='login'?'signup':'login')} className="rounded-2xl px-4 py-2 border">
                  Switch to {authMode==='login'?'Sign up':'Login'}
                </button>
              </div>
              <div className="md:col-span-4 text-xs text-slate-500">You can test auth in preview (mock token) or click <b>Connect</b> to use the real backend.</div>
            </form>
          </section>
        )}

        {(activeView==='patient' || activeView==='doctor') && (
          <div className="grid md:grid-cols-3 gap-6">
            {activeView==='patient' && (
              <form onSubmit={createAppointment} className="md:col-span-1 bg-white rounded-2xl shadow p-5 grid gap-4">
                <h2 className="text-xl font-semibold">Book an appointment</h2>
                <div className="grid gap-1">
                  <label className="text-sm">Patient name</label>
                  <input className="border rounded-xl px-3 py-2" value={patientName} onChange={e=>setPatientName(e.target.value)} placeholder="e.g., Anwar H." />
                </div>
                <div className="grid gap-1">
                  <label className="text-sm">Doctor</label>
                  <select className="border rounded-xl px-3 py-2" value={doctorId} onChange={e=>setDoctorId(e.target.value)}>
                    {doctors.map(d => (
                      <option key={d.id} value={d.id}>{d.name} — {d.specialty}</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1">
                  <label className="text-sm">Available slot</label>
                  <select className="border rounded-xl px-3 py-2" value={slot} onChange={e=>setSlot(e.target.value)}>
                    {(selectedDoctor?.slots || []).map(s => (
                      <option key={s} value={s}>{fmt(s)}</option>
                    ))}
                  </select>
                </div>
                <button disabled={loading || !patientName || !doctorId || !slot || (!useMock && !token)} className="rounded-2xl px-4 py-2 bg-black text-white disabled:opacity-50">
                  {loading ? 'Booking...' : (!useMock && !token ? 'Login to book' : 'Create appointment')}
                </button>
                <p className="text-xs text-slate-500">{useMock ? 'Using mock data (preview mode)' : token ? 'Connected to backend (auth on)' : 'Connected — login required for booking'}</p>
              </form>
            )}

            <section className="md:col-span-1 bg-white rounded-2xl shadow p-5">
              <h2 className="text-xl font-semibold mb-3">Doctors</h2>
              <ul className="space-y-3">
                {doctors.map(d => (
                  <li key={d.id} className="border rounded-xl p-3">
                    <div className="font-medium">{d.name}</div>
                    <div className="text-sm text-slate-600">{d.specialty}</div>
                    <div className="text-xs text-slate-500 mt-1">{d.slots.length} open slot(s)</div>
                  </li>
                ))}
                {!doctors.length && <div className="text-sm text-slate-500">No doctors loaded.</div>}
              </ul>
            </section>

            <section className="md:col-span-1 bg-white rounded-2xl shadow p-5">
              <h2 className="text-xl font-semibold mb-3">Appointments</h2>
              <ul className="space-y-3">
                {appts.map(a => (
                  <li key={a.id} className="border rounded-xl p-3">
                    <div className="font-medium">{a.patientName}</div>
                    <div className="text-sm">{a.doctorName || (doctors.find(d=>d.id===a.doctorId)||{}).name}</div>
                    <div className="text-xs text-slate-600">{fmt(a.time)}</div>
                  </li>
                ))}
                {!appts.length && <div className="text-sm text-slate-500">No appointments yet.</div>}
              </ul>
            </section>
          </div>
        )}

        <footer className="text-xs text-slate-500">
          <p>Start the backend at <code>http://localhost:5199</code>. Use top-right <b>Login</b>/<b>Sign up</b> and <b>Connect</b> to switch from mock to real data.</p>
        </footer>
      </div>
    </div>
  );
}
