import React, { useState, useEffect, useRef, useCallback } from "react";

// ─── CONSTANTS ─────────────────────────────────────────────────────────────
const HADIR_BEFORE = 7; // sebelum jam 7 = hadir
const TERLAMBAT_BEFORE = 9; // jam 7–9 = terlambat, sesudah = alpha
const CHALLENGES = [
  { id: "senyum", label: "😄 Senyum!", desc: "Berikan senyum terbaikmu" },
  { id: "kedip", label: "😉 Kedipkan Mata!", desc: "Kedipkan salah satu mata" },
  { id: "kanan", label: "👉 Hadap Kanan", desc: "Putar kepala ke kanan" },
  { id: "kiri", label: "👈 Hadap Kiri", desc: "Putar kepala ke kiri" },
  { id: "atas", label: "☝️ Lihat Atas", desc: "Arahkan pandangan ke atas" },
];
const VOICE_PHRASE = "saya hadir hari ini";

// ─── UTILITIES ─────────────────────────────────────────────────────────────
const getDeviceId = () => {
  let id = localStorage.getItem("deviceId");
  if (!id) {
    id = "dev_" + Math.random().toString(36).substr(2, 12) + Date.now();
    localStorage.setItem("deviceId", id);
  }
  return id;
};

const getStatus = () => {
  const h = new Date().getHours();
  if (h < HADIR_BEFORE) return { label: "Hadir", color: "#10b981", icon: "✅" };
  if (h < TERLAMBAT_BEFORE) return { label: "Terlambat", color: "#f59e0b", icon: "⚠️" };
  return { label: "Alpha", color: "#ef4444", icon: "❌" };
};

const formatDate = (d = new Date()) =>
  d.toLocaleDateString("id-ID", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

const formatTime = (d = new Date()) =>
  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const loadRecords = () => {
  try { return JSON.parse(localStorage.getItem("attendanceRecords") || "[]"); }
  catch { return []; }
};

const saveRecord = (rec) => {
  const recs = loadRecords();
  recs.unshift(rec);
  localStorage.setItem("attendanceRecords", JSON.stringify(recs));
  return recs;
};

const exportCSV = (records) => {
  const header = ["Nama", "Kelas", "Tanggal", "Jam", "Status", "Challenge", "Device ID"];
  const rows = records.map(r => [r.name, r.kelas, r.date, r.time, r.status, r.challenge, r.deviceId]);
  const csv = [header, ...rows].map(r => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `absensi_${new Date().toISOString().slice(0,10)}.csv`; a.click();
};

// ─── WATERMARK CANVAS ──────────────────────────────────────────────────────
const addWatermark = (imgSrc, name, kelas) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const now = new Date();
      const lines = [
        `👤 ${name} | ${kelas}`,
        `📅 ${formatDate(now)}`,
        `⏰ ${formatTime(now)}`,
        `🏫 ABSENSI DIGITAL PINTAR`,
      ];
      const pad = 16, lh = 28, bh = lines.length * lh + pad * 2;
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.roundRect(pad, img.height - bh - pad, img.width - pad * 2, bh, 12);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px monospace";
      lines.forEach((l, i) => ctx.fillText(l, pad * 2, img.height - bh - pad + pad + lh * (i + 1) - 4));
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.src = imgSrc;
  });

// ─── GLOBAL STYLES ─────────────────────────────────────────────────────────
const injectStyles = () => {
  if (document.getElementById("app-styles")) return;
  const s = document.createElement("style");
  s.id = "app-styles";
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;600;700;800&family=JetBrains+Mono:wght@400;700&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#0a0a12;font-family:'Sora',sans-serif;color:#e8e8f0;min-height:100vh;overflow-x:hidden}
    ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-track{background:#111} ::-webkit-scrollbar-thumb{background:#4f46e5;border-radius:4px}
    @keyframes fadeUp{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    @keyframes ping{0%{transform:scale(1);opacity:1}100%{transform:scale(2.2);opacity:0}}
    @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
    @keyframes gradShift{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
    .anim-fadeUp{animation:fadeUp .5s ease both}
    .anim-fadeIn{animation:fadeIn .4s ease both}
    .glass{background:rgba(255,255,255,.04);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.08);border-radius:20px}
    .btn{display:flex;align-items:center;justify-content:center;gap:8px;padding:14px 28px;border-radius:14px;border:none;cursor:pointer;font-family:'Sora',sans-serif;font-weight:700;font-size:15px;transition:all .2s;outline:none}
    .btn-primary{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;box-shadow:0 4px 20px rgba(79,70,229,.4)}
    .btn-primary:hover{transform:translateY(-2px);box-shadow:0 8px 28px rgba(79,70,229,.5)}
    .btn-primary:active{transform:translateY(0)}
    .btn-success{background:linear-gradient(135deg,#059669,#10b981);color:#fff;box-shadow:0 4px 20px rgba(16,185,129,.35)}
    .btn-danger{background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff}
    .btn-ghost{background:rgba(255,255,255,.06);color:#a8a8c0;border:1px solid rgba(255,255,255,.1)}
    .btn-ghost:hover{background:rgba(255,255,255,.1);color:#fff}
    .input{width:100%;padding:14px 18px;border-radius:14px;border:1.5px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#fff;font-family:'Sora',sans-serif;font-size:15px;outline:none;transition:border-color .2s}
    .input:focus{border-color:#4f46e5}
    .input::placeholder{color:#4a4a6a}
    .badge{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:100px;font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase}
    .tag-hadir{background:rgba(16,185,129,.15);color:#10b981;border:1px solid rgba(16,185,129,.3)}
    .tag-terlambat{background:rgba(245,158,11,.15);color:#f59e0b;border:1px solid rgba(245,158,11,.3)}
    .tag-alpha{background:rgba(239,68,68,.15);color:#ef4444;border:1px solid rgba(239,68,68,.3)}
    .mono{font-family:'JetBrains Mono',monospace}
    .mesh-bg{position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:0}
    .step-circle{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0}
    .step-active{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;box-shadow:0 0 16px rgba(79,70,229,.5)}
    .step-done{background:linear-gradient(135deg,#059669,#10b981);color:#fff}
    .step-pending{background:rgba(255,255,255,.08);color:#6b7280}
    video,canvas{border-radius:16px}
  `;
  document.head.appendChild(s);
};

// ─── MESH BACKGROUND ───────────────────────────────────────────────────────
const MeshBg = () => (
  <svg className="mesh-bg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="g1" cx="20%" cy="20%"><stop offset="0%" stopColor="#4f46e5" stopOpacity=".3"/><stop offset="100%" stopColor="transparent"/></radialGradient>
      <radialGradient id="g2" cx="80%" cy="80%"><stop offset="0%" stopColor="#7c3aed" stopOpacity=".25"/><stop offset="100%" stopColor="transparent"/></radialGradient>
      <radialGradient id="g3" cx="80%" cy="20%"><stop offset="0%" stopColor="#0891b2" stopOpacity=".2"/><stop offset="100%" stopColor="transparent"/></radialGradient>
    </defs>
    <rect width="800" height="600" fill="url(#g1)"/>
    <rect width="800" height="600" fill="url(#g2)"/>
    <rect width="800" height="600" fill="url(#g3)"/>
  </svg>
);

// ─── SPLASH SCREEN ─────────────────────────────────────────────────────────
const SplashScreen = ({ onDone }) => {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setProgress(p => { if (p >= 100) { clearInterval(t); setTimeout(onDone, 300); return 100; } return p + 2; }), 50);
    return () => clearInterval(t);
  }, [onDone]);
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",gap:32,position:"relative",zIndex:1}}>
      <div style={{animation:"float 3s ease-in-out infinite",textAlign:"center"}}>
        <div style={{width:120,height:120,borderRadius:32,background:"linear-gradient(135deg,#4f46e5,#7c3aed)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:56,margin:"0 auto",boxShadow:"0 20px 60px rgba(79,70,229,.5)"}}>🏫</div>
      </div>
      <div style={{textAlign:"center",animation:"fadeUp .6s .2s ease both"}}>
        <h1 style={{fontSize:32,fontWeight:800,background:"linear-gradient(135deg,#a5b4fc,#7c3aed)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",letterSpacing:-1}}>AbsensiPintar</h1>
        <p style={{color:"#6b7280",marginTop:8,fontSize:14,letterSpacing:2,textTransform:"uppercase"}}>Sistem Absensi Digital</p>
      </div>
      <div style={{width:240,animation:"fadeUp .6s .4s ease both"}}>
        <div style={{background:"rgba(255,255,255,.06)",borderRadius:100,height:4,overflow:"hidden"}}>
          <div style={{height:"100%",background:"linear-gradient(90deg,#4f46e5,#7c3aed)",width:`${progress}%`,transition:"width .05s linear",borderRadius:100}}/>
        </div>
        <p className="mono" style={{textAlign:"center",marginTop:12,fontSize:12,color:"#4f46e5"}}>{progress}%</p>
      </div>
      <p style={{position:"absolute",bottom:32,color:"#2d2d4a",fontSize:12,letterSpacing:1}}>v2.0 • SMKN Digital</p>
    </div>
  );
};

// ─── INPUT SCREEN ──────────────────────────────────────────────────────────
const InputScreen = ({ onSave }) => {
  const [name, setName] = useState("");
  const [kelas, setKelas] = useState("");
  const [err, setErr] = useState("");
  const save = () => {
    if (!name.trim() || !kelas.trim()) { setErr("Lengkapi semua data dulu ya!"); return; }
    const data = { name: name.trim(), kelas: kelas.trim(), deviceId: getDeviceId() };
    localStorage.setItem("studentData", JSON.stringify(data));
    onSave(data);
  };
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",padding:24,position:"relative",zIndex:1}}>
      <div className="glass anim-fadeUp" style={{width:"100%",maxWidth:420,padding:40}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{fontSize:48,marginBottom:12}}>👤</div>
          <h2 style={{fontSize:24,fontWeight:800,letterSpacing:-0.5}}>Data Dirimu</h2>
          <p style={{color:"#6b7280",marginTop:8,fontSize:14}}>Diisi sekali, disimpan selamanya</p>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          <div>
            <label style={{fontSize:12,fontWeight:700,color:"#6b7280",textTransform:"uppercase",letterSpacing:1,display:"block",marginBottom:8}}>Nama Lengkap</label>
            <input className="input" placeholder="Contoh: Budi Santoso" value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&save()}/>
          </div>
          <div>
            <label style={{fontSize:12,fontWeight:700,color:"#6b7280",textTransform:"uppercase",letterSpacing:1,display:"block",marginBottom:8}}>Kelas</label>
            <input className="input" placeholder="Contoh: XII RPL 1" value={kelas} onChange={e=>setKelas(e.target.value)} onKeyDown={e=>e.key==="Enter"&&save()}/>
          </div>
          {err && <p style={{color:"#ef4444",fontSize:13,textAlign:"center",background:"rgba(239,68,68,.1)",padding:"10px 16px",borderRadius:10}}>{err}</p>}
          <button className="btn btn-primary" style={{marginTop:8,width:"100%"}} onClick={save}>
            <span>Simpan & Lanjut</span><span>→</span>
          </button>
        </div>
        <div style={{marginTop:24,padding:"14px 16px",background:"rgba(79,70,229,.1)",borderRadius:12,border:"1px solid rgba(79,70,229,.2)"}}>
          <p style={{fontSize:12,color:"#a5b4fc",textAlign:"center"}}>🔒 Device ID kamu direkam otomatis sebagai identitas unik — 1 HP untuk 1 siswa</p>
        </div>
      </div>
    </div>
  );
};

// ─── CAMERA COMPONENT ──────────────────────────────────────────────────────
const CameraCapture = ({ challenge, onCapture }) => {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [captured, setCaptured] = useState(null);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    let s;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then(st => { s = st; setStream(st); if (videoRef.current) videoRef.current.srcObject = st; })
      .catch(() => setError("Kamera tidak bisa diakses. Pastikan izin kamera sudah diberikan."));
    return () => { if (s) s.getTracks().forEach(t => t.stop()); };
  }, []);

  const startCountdown = () => {
    setCountdown(3);
    let c = 3;
    const interval = setInterval(() => {
      c--;
      setCountdown(c);
      if (c === 0) { clearInterval(interval); takePicture(); setCountdown(null); }
    }, 1000);
  };

  const takePicture = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext("2d").drawImage(videoRef.current, 0, 0);
    // Mirror flip for selfie
    const ctx2 = document.createElement("canvas");
    ctx2.width = canvas.width; ctx2.height = canvas.height;
    const c = ctx2.getContext("2d");
    c.translate(canvas.width, 0); c.scale(-1, 1); c.drawImage(canvas, 0, 0);
    const dataUrl = ctx2.toDataURL("image/jpeg", 0.9);
    setCaptured(dataUrl);
    if (stream) stream.getTracks().forEach(t => t.stop());
  };

  const retake = () => {
    setCaptured(null);
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then(st => { setStream(st); if (videoRef.current) videoRef.current.srcObject = st; });
  };

  if (error) return (
    <div style={{textAlign:"center",padding:24,background:"rgba(239,68,68,.1)",borderRadius:16,border:"1px solid rgba(239,68,68,.2)"}}>
      <p style={{fontSize:32,marginBottom:12}}>📷</p>
      <p style={{color:"#ef4444",fontSize:14}}>{error}</p>
      <button className="btn btn-ghost" style={{marginTop:12}} onClick={() => setError("")}>Coba Lagi</button>
    </div>
  );

  return (
    <div style={{textAlign:"center"}}>
      <div style={{background:"linear-gradient(135deg,rgba(79,70,229,.2),rgba(124,58,237,.2))",borderRadius:20,padding:20,marginBottom:16,border:"1.5px solid rgba(79,70,229,.3)"}}>
        <p style={{fontSize:28}}>{challenge.label}</p>
        <p style={{fontSize:13,color:"#a5b4fc",marginTop:4}}>{challenge.desc}</p>
      </div>
      <div style={{position:"relative",display:"inline-block",width:"100%"}}>
        {!captured ? (
          <>
            <video ref={videoRef} autoPlay muted playsInline style={{width:"100%",maxHeight:280,objectFit:"cover",transform:"scaleX(-1)",borderRadius:16,background:"#111"}}/>
            {countdown !== null && (
              <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(0,0,0,.5)",borderRadius:16}}>
                <span style={{fontSize:80,fontWeight:900,color:"#fff",textShadow:"0 0 30px #4f46e5"}}>{countdown || "📸"}</span>
              </div>
            )}
          </>
        ) : (
          <img src={captured} alt="selfie" style={{width:"100%",maxHeight:280,objectFit:"cover",borderRadius:16}}/>
        )}
      </div>
      <div style={{display:"flex",gap:12,marginTop:16}}>
        {!captured ? (
          <button className="btn btn-primary" style={{flex:1}} onClick={startCountdown} disabled={countdown !== null}>
            {countdown !== null ? `📸 ${countdown}...` : "📸 Ambil Selfie"}
          </button>
        ) : (
          <>
            <button className="btn btn-ghost" style={{flex:1}} onClick={retake}>🔄 Ulang</button>
            <button className="btn btn-success" style={{flex:1}} onClick={() => onCapture(captured)}>✅ Pakai Foto Ini</button>
          </>
        )}
      </div>
    </div>
  );
};

// ─── VOICE COMPONENT ───────────────────────────────────────────────────────
const VoiceValidation = ({ onSuccess }) => {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState("idle"); // idle | listening | success | fail
  const [error, setError] = useState("");
  const recogRef = useRef(null);

  const start = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setError("Browser tidak mendukung voice recognition. Gunakan Chrome!"); return; }
    const r = new SpeechRecognition();
    r.lang = "id-ID"; r.continuous = false; r.interimResults = true;
    r.onstart = () => { setListening(true); setStatus("listening"); setTranscript(""); };
    r.onresult = (e) => {
      const t = Array.from(e.results).map(r => r[0].transcript).join(" ").toLowerCase();
      setTranscript(t);
      if (e.results[0].isFinal) {
        const ok = t.includes("saya hadir") || t.includes("saya hadir hari ini");
        setStatus(ok ? "success" : "fail");
        setListening(false);
        if (ok) setTimeout(() => onSuccess(), 800);
      }
    };
    r.onerror = () => { setStatus("fail"); setListening(false); };
    r.onend = () => setListening(false);
    recogRef.current = r;
    r.start();
  };

  const reset = () => { setStatus("idle"); setTranscript(""); setError(""); };

  return (
    <div style={{textAlign:"center"}}>
      <div style={{padding:32,background:"rgba(255,255,255,.03)",borderRadius:20,border:"1px solid rgba(255,255,255,.08)",marginBottom:16}}>
        <div style={{fontSize:48,marginBottom:12,animation:listening?"pulse 1s infinite":"none"}}>🎤</div>
        <p style={{fontSize:14,color:"#9ca3af",marginBottom:8}}>Ucapkan dengan jelas:</p>
        <div className="glass mono" style={{padding:"12px 20px",borderRadius:12,fontSize:18,fontWeight:700,color:"#a5b4fc",letterSpacing:.5,display:"inline-block"}}>
          "Saya hadir hari ini"
        </div>
      </div>

      {status === "listening" && (
        <div style={{marginBottom:16,animation:"fadeIn .3s ease"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            {[0,1,2,3,4].map(i=>(
              <div key={i} style={{width:4,borderRadius:4,background:"#4f46e5",animation:`pulse ${.5+i*.1}s ${i*.1}s infinite`,height:[12,20,28,20,12][i]}}/>
            ))}
          </div>
          {transcript && <p style={{marginTop:12,color:"#e8e8f0",fontSize:14,fontStyle:"italic"}}>"{transcript}"</p>}
        </div>
      )}

      {status === "success" && (
        <div style={{padding:"14px 20px",background:"rgba(16,185,129,.15)",borderRadius:14,border:"1px solid rgba(16,185,129,.3)",marginBottom:16,animation:"fadeIn .3s ease"}}>
          <p style={{color:"#10b981",fontWeight:700}}>✅ Suara terverifikasi!</p>
        </div>
      )}
      {status === "fail" && (
        <div style={{padding:"14px 20px",background:"rgba(239,68,68,.1)",borderRadius:14,border:"1px solid rgba(239,68,68,.2)",marginBottom:16,animation:"fadeIn .3s ease"}}>
          <p style={{color:"#ef4444",fontWeight:700}}>❌ Tidak cocok. Coba lagi!</p>
          {transcript && <p style={{fontSize:13,color:"#9ca3af",marginTop:4}}>Terdengar: "{transcript}"</p>}
        </div>
      )}
      {error && <p style={{color:"#f59e0b",fontSize:13,marginBottom:12}}>{error}</p>}

      {status !== "success" && (
        <div style={{display:"flex",gap:12}}>
          {status === "fail" && <button className="btn btn-ghost" style={{flex:1}} onClick={reset}>Reset</button>}
          <button className="btn btn-primary" style={{flex:1}} onClick={start} disabled={listening}>
            {listening ? "🎙️ Mendengarkan..." : "🎤 Mulai Bicara"}
          </button>
          {/* Dev bypass */}
          <button className="btn btn-ghost" style={{flex:0,padding:"14px 14px",fontSize:12}} title="Bypass (Demo)" onClick={()=>{setStatus("success");setTimeout(()=>onSuccess(),400)}}>🔧</button>
        </div>
      )}
    </div>
  );
};

// ─── ATTENDANCE SCREEN ─────────────────────────────────────────────────────
const AttendanceScreen = ({ student, onComplete, onHistory }) => {
  const [step, setStep] = useState(0); // 0=challenge, 1=camera, 2=voice, 3=confirm
  const [challenge] = useState(() => CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)]);
  const [photo, setPhoto] = useState(null);
  const [voiceDone, setVoiceDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const status = getStatus();
  const now = new Date();

  // Check already absen today
  const todayKey = now.toISOString().slice(0, 10);
  const records = loadRecords();
  const todayRecord = records.find(r => r.date.includes(todayKey) && r.deviceId === student.deviceId);

  const handleCapture = async (raw) => {
    const wm = await addWatermark(raw, student.name, student.kelas);
    setPhoto(wm);
    setStep(2);
  };

  const handleVoice = () => { setVoiceDone(true); setStep(3); };

  const handleSave = async () => {
    setSaving(true);
    const rec = {
      id: Date.now(),
      name: student.name,
      kelas: student.kelas,
      deviceId: student.deviceId,
      date: formatDate(now),
      time: formatTime(now),
      status: status.label,
      challenge: challenge.id,
      photo,
      isoDate: now.toISOString(),
    };
    const all = saveRecord(rec);
    setSaving(false);
    onComplete(rec, all);
  };

  if (todayRecord) return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",padding:24,position:"relative",zIndex:1}}>
      <div className="glass anim-fadeUp" style={{width:"100%",maxWidth:420,padding:40,textAlign:"center"}}>
        <div style={{fontSize:64,marginBottom:16}}>✅</div>
        <h2 style={{fontSize:22,fontWeight:800,marginBottom:8}}>Sudah Absen Hari Ini!</h2>
        <p style={{color:"#6b7280",marginBottom:24}}>Kamu absen pada <strong style={{color:"#a5b4fc"}}>{todayRecord.time}</strong></p>
        <div className={`badge tag-${todayRecord.status.toLowerCase()}`} style={{margin:"0 auto 24px",fontSize:16,padding:"10px 24px"}}>
          {status.icon} {todayRecord.status}
        </div>
        {todayRecord.photo && <img src={todayRecord.photo} alt="foto" style={{width:"100%",borderRadius:16,marginBottom:24,maxHeight:200,objectFit:"cover"}}/>}
        <button className="btn btn-ghost" style={{width:"100%"}} onClick={onHistory}>📊 Lihat Riwayat</button>
      </div>
    </div>
  );

  const steps = ["Challenge", "Selfie", "Suara", "Konfirmasi"];

  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-start",minHeight:"100vh",padding:24,paddingTop:40,position:"relative",zIndex:1}}>
      <div style={{width:"100%",maxWidth:460}}>
        {/* Header */}
        <div className="anim-fadeUp" style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
          <div>
            <p style={{fontSize:12,color:"#6b7280",textTransform:"uppercase",letterSpacing:1,marginBottom:4}}>Selamat datang,</p>
            <h2 style={{fontSize:22,fontWeight:800}}>{student.name}</h2>
            <p style={{color:"#6b7280",fontSize:14}}>{student.kelas}</p>
          </div>
          <div style={{textAlign:"right"}}>
            <div className={`badge tag-${status.label.toLowerCase()}`}>{status.icon} {status.label}</div>
            <p className="mono" style={{fontSize:11,color:"#4b5563",marginTop:6}}>{formatTime()}</p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="anim-fadeUp glass" style={{padding:"16px 20px",marginBottom:24,display:"flex",gap:12,alignItems:"center"}}>
          {steps.map((s, i) => (
            <div key={i} style={{display:"flex",alignItems:"center",gap:8,flex:i<3?1:0}}>
              <div className={`step-circle ${i < step ? "step-done" : i === step ? "step-active" : "step-pending"}`}>
                {i < step ? "✓" : i + 1}
              </div>
              <span style={{fontSize:12,color:i===step?"#a5b4fc":i<step?"#10b981":"#4b5563",fontWeight:i===step?700:400,whiteSpace:"nowrap"}}>{s}</span>
              {i < 3 && <div style={{flex:1,height:1,background:i<step?"rgba(16,185,129,.3)":"rgba(255,255,255,.06)",borderRadius:1}}/>}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="glass anim-fadeUp" style={{padding:28}}>
          {step === 0 && (
            <div style={{textAlign:"center"}}>
              <div style={{fontSize:56,marginBottom:16,animation:"float 2s ease-in-out infinite"}}>{challenge.label.split(" ")[0]}</div>
              <h3 style={{fontSize:20,fontWeight:800,marginBottom:8}}>Challenge Hari Ini</h3>
              <p style={{color:"#9ca3af",marginBottom:8,fontSize:14}}>Lakukan instruksi berikut saat selfie:</p>
              <div style={{padding:"20px 24px",background:"linear-gradient(135deg,rgba(79,70,229,.15),rgba(124,58,237,.1))",borderRadius:16,border:"1.5px solid rgba(79,70,229,.3)",marginBottom:24}}>
                <p style={{fontSize:22,fontWeight:800,color:"#a5b4fc"}}>{challenge.label}</p>
                <p style={{fontSize:14,color:"#6b7280",marginTop:4}}>{challenge.desc}</p>
              </div>
              <button className="btn btn-primary" style={{width:"100%"}} onClick={()=>setStep(1)}>Siap, Lanjut Selfie →</button>
            </div>
          )}
          {step === 1 && <CameraCapture challenge={challenge} onCapture={handleCapture}/>}
          {step === 2 && <VoiceValidation onSuccess={handleVoice}/>}
          {step === 3 && (
            <div>
              <h3 style={{fontSize:18,fontWeight:800,marginBottom:20,textAlign:"center"}}>📋 Konfirmasi Absensi</h3>
              {photo && <img src={photo} alt="selfie" style={{width:"100%",borderRadius:16,marginBottom:20,maxHeight:220,objectFit:"cover"}}/>}
              <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:24}}>
                {[
                  ["👤 Nama", student.name],
                  ["🏫 Kelas", student.kelas],
                  ["📅 Tanggal", formatDate(now)],
                  ["⏰ Waktu", formatTime(now)],
                  ["🎯 Challenge", challenge.label],
                  ["📊 Status", status.label],
                ].map(([k,v])=>(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 14px",background:"rgba(255,255,255,.04)",borderRadius:10}}>
                    <span style={{fontSize:13,color:"#6b7280"}}>{k}</span>
                    <span style={{fontSize:13,fontWeight:700,color:k.includes("Status")?status.color:"#e8e8f0"}}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{display:"flex",gap:12}}>
                <button className="btn btn-ghost" style={{flex:1}} onClick={()=>setStep(0)}>🔄 Ulangi</button>
                <button className="btn btn-success" style={{flex:2}} onClick={handleSave} disabled={saving}>
                  {saving ? "💾 Menyimpan..." : "✅ Simpan Absensi"}
                </button>
              </div>
            </div>
          )}
        </div>
        <button className="btn btn-ghost" style={{width:"100%",marginTop:16}} onClick={onHistory}>📊 Riwayat Absensi</button>
      </div>
    </div>
  );
};

// ─── SUCCESS SCREEN ────────────────────────────────────────────────────────
const SuccessScreen = ({ record, onHistory, onBack }) => (
  <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",padding:24,position:"relative",zIndex:1}}>
    <div className="glass anim-fadeUp" style={{width:"100%",maxWidth:420,padding:40,textAlign:"center"}}>
      <div style={{position:"relative",marginBottom:24}}>
        <div style={{width:100,height:100,borderRadius:50,background:"linear-gradient(135deg,#059669,#10b981)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:48,margin:"0 auto",boxShadow:"0 0 40px rgba(16,185,129,.4)"}}>✅</div>
        <div style={{position:"absolute",inset:0,borderRadius:50,border:"2px solid rgba(16,185,129,.4)",animation:"ping 1.5s ease-out infinite",margin:"auto",width:100,height:100}}/>
      </div>
      <h2 style={{fontSize:26,fontWeight:900,marginBottom:8}}>Absensi Berhasil!</h2>
      <p style={{color:"#6b7280",marginBottom:24,fontSize:14}}>Data kamu sudah tersimpan dengan aman 🎉</p>
      {record.photo && <img src={record.photo} alt="selfie" style={{width:"100%",borderRadius:16,marginBottom:20,maxHeight:200,objectFit:"cover"}}/>}
      <div className={`badge tag-${record.status.toLowerCase()}`} style={{margin:"0 auto 20px",fontSize:15,padding:"10px 28px"}}>
        {record.status === "Hadir" ? "✅" : record.status === "Terlambat" ? "⚠️" : "❌"} {record.status}
      </div>
      <p className="mono" style={{fontSize:12,color:"#4b5563",marginBottom:24}}>{record.date} · {record.time}</p>
      <div style={{display:"flex",gap:12}}>
        <button className="btn btn-ghost" style={{flex:1}} onClick={onBack}>🏠 Home</button>
        <button className="btn btn-primary" style={{flex:1}} onClick={onHistory}>📊 Riwayat</button>
      </div>
    </div>
  </div>
);

// ─── HISTORY SCREEN ────────────────────────────────────────────────────────
const HistoryScreen = ({ student, onBack }) => {
  const [records, setRecords] = useState(loadRecords);
  const [filter, setFilter] = useState("all"); // all | today | week | month
  const [search, setSearch] = useState("");

  const now = new Date();
  const filtered = records.filter(r => {
    const d = new Date(r.isoDate);
    if (filter === "today") return d.toDateString() === now.toDateString();
    if (filter === "week") { const w = new Date(now); w.setDate(now.getDate()-7); return d >= w; }
    if (filter === "month") { const m = new Date(now); m.setDate(now.getDate()-30); return d >= m; }
    return true;
  }).filter(r => !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.kelas.toLowerCase().includes(search.toLowerCase()));

  const stats = { hadir: filtered.filter(r=>r.status==="Hadir").length, terlambat: filtered.filter(r=>r.status==="Terlambat").length, alpha: filtered.filter(r=>r.status==="Alpha").length };

  const clearAll = () => { if (window.confirm("Hapus semua data absensi?")) { localStorage.removeItem("attendanceRecords"); setRecords([]); } };

  return (
    <div style={{minHeight:"100vh",padding:24,paddingTop:40,position:"relative",zIndex:1}}>
      <div style={{maxWidth:520,margin:"0 auto"}}>
        {/* Header */}
        <div className="anim-fadeUp" style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}>
          <div>
            <button onClick={onBack} style={{background:"none",border:"none",color:"#6b7280",cursor:"pointer",fontSize:14,padding:0,display:"flex",alignItems:"center",gap:6,marginBottom:8}}>← Kembali</button>
            <h2 style={{fontSize:24,fontWeight:800}}>📊 Riwayat Absensi</h2>
          </div>
          <button className="btn btn-ghost" style={{padding:"10px 16px",fontSize:13}} onClick={()=>exportCSV(filtered)}>📤 Export CSV</button>
        </div>

        {/* Stats */}
        <div className="anim-fadeUp" style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:20}}>
          {[["Hadir","#10b981",stats.hadir,"✅"],["Terlambat","#f59e0b",stats.terlambat,"⚠️"],["Alpha","#ef4444",stats.alpha,"❌"]].map(([l,c,n,ic])=>(
            <div key={l} className="glass" style={{padding:"16px 12px",textAlign:"center"}}>
              <p style={{fontSize:22}}>{ic}</p>
              <p style={{fontSize:28,fontWeight:900,color:c}}>{n}</p>
              <p style={{fontSize:11,color:"#6b7280",marginTop:2}}>{l}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="anim-fadeUp glass" style={{padding:16,marginBottom:16}}>
          <input className="input" placeholder="🔍 Cari nama / kelas..." value={search} onChange={e=>setSearch(e.target.value)} style={{marginBottom:12}}/>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            {[["all","Semua"],["today","Hari Ini"],["week","7 Hari"],["month","30 Hari"]].map(([v,l])=>(
              <button key={v} onClick={()=>setFilter(v)} className={`btn ${filter===v?"btn-primary":"btn-ghost"}`} style={{padding:"8px 16px",fontSize:13,flex:1}}>
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Records */}
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {filtered.length === 0 ? (
            <div className="glass anim-fadeIn" style={{padding:40,textAlign:"center"}}>
              <p style={{fontSize:40,marginBottom:12}}>📭</p>
              <p style={{color:"#6b7280"}}>Belum ada data absensi</p>
            </div>
          ) : filtered.map((r, i) => (
            <div key={r.id} className="glass anim-fadeUp" style={{padding:18,animationDelay:`${i*0.05}s`,display:"flex",gap:16,alignItems:"center"}}>
              {r.photo ? (
                <img src={r.photo} alt="" style={{width:60,height:60,borderRadius:12,objectFit:"cover",flexShrink:0}}/>
              ) : (
                <div style={{width:60,height:60,borderRadius:12,background:"rgba(255,255,255,.06)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,flexShrink:0}}>👤</div>
              )}
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
                  <div>
                    <p style={{fontWeight:700,fontSize:15}}>{r.name}</p>
                    <p style={{color:"#6b7280",fontSize:13}}>{r.kelas}</p>
                  </div>
                  <span className={`badge tag-${r.status.toLowerCase()}`} style={{fontSize:11,flexShrink:0}}>
                    {r.status==="Hadir"?"✅":r.status==="Terlambat"?"⚠️":"❌"} {r.status}
                  </span>
                </div>
                <div style={{display:"flex",gap:12,marginTop:6}}>
                  <p className="mono" style={{fontSize:11,color:"#4b5563"}}>{r.time}</p>
                  <p style={{fontSize:11,color:"#4b5563"}}>•</p>
                  <p style={{fontSize:11,color:"#4b5563"}}>🎯 {r.challenge}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {records.length > 0 && (
          <button className="btn btn-danger" style={{width:"100%",marginTop:20,opacity:.7}} onClick={clearAll}>🗑️ Hapus Semua Data</button>
        )}
      </div>
    </div>
  );
};

// ─── MAIN APP ───────────────────────────────────────────────────────────────
export default function App() {
  useEffect(() => injectStyles(), []);
  const [screen, setScreen] = useState("splash");
  const [student, setStudent] = useState(null);
  const [lastRecord, setLastRecord] = useState(null);
  const [allRecords, setAllRecords] = useState([]);

  useEffect(() => {
    if (screen === "splash") {
      const t = setTimeout(() => {
        const saved = localStorage.getItem("studentData");
        if (saved) { setStudent(JSON.parse(saved)); setScreen("attendance"); }
        else setScreen("input");
      }, 3200);
      return () => clearTimeout(t);
    }
  }, [screen]);

  const handleSaveStudent = (data) => { setStudent(data); setScreen("attendance"); };
  const handleComplete = (rec, all) => { setLastRecord(rec); setAllRecords(all); setScreen("success"); };
  const goHome = () => setScreen("attendance");
  const goHistory = () => setScreen("history");

  return (
    <div style={{position:"relative",minHeight:"100vh"}}>
      <MeshBg/>
      {screen === "splash" && <SplashScreen onDone={() => {}} />}
      {screen === "input" && <InputScreen onSave={handleSaveStudent}/>}
      {screen === "attendance" && student && <AttendanceScreen student={student} onComplete={handleComplete} onHistory={goHistory}/>}
      {screen === "success" && lastRecord && <SuccessScreen record={lastRecord} onHistory={goHistory} onBack={goHome}/>}
      {screen === "history" && <HistoryScreen student={student} onBack={goHome}/>}
    </div>
  );
}