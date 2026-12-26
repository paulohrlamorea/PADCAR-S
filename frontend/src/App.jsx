import React, { useState, useEffect, useMemo } from 'react';
import {
  Car, Bell, Search, Camera, ScanLine, Barcode, Activity, Warehouse,
  Home, Compass, User, ChevronDown, ChevronRight, ChevronLeft,
  Eye, EyeOff, Check, Plus, X, LogOut, Clock, AlertCircle, Loader2,
} from 'lucide-react';
import { supabase } from './lib/supabase';

const BRANDS = [
  { id: 'Fiat', abbr: 'FIAT', label: 'Fiat' },
  { id: 'VW', abbr: 'VW', label: 'VW' },
  { id: 'Chevrolet', abbr: 'GM', label: 'Chevrolet' },
  { id: 'Ford', abbr: 'FORD', label: 'Ford' },
  { id: 'Toyota', abbr: 'TOY', label: 'Toyota' },
  { id: 'Honda', abbr: 'HON', label: 'Honda' },
];

const CATEGORIES = ['Todas', 'Freios', 'Filtros', 'Motor', 'Suspensão', 'Elétrica'];

export default function App() {
  const [screen, setScreen] = useState('onboarding');
  const [activeTab, setActiveTab] = useState('home');
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [oauthProcessing, setOauthProcessing] = useState(() => {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    return hash.includes('access_token') || hash.includes('refresh_token') || search.includes('code=');
  });

  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'dark') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  // Auth forms
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState('Motorista / Entusiasta');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPwd, setShowRegPwd] = useState(false);

  // Garagem e Peças (Supabase real)
  const [cars, setCars] = useState([]);
  const [parts, setParts] = useState([]);
  const [activeCarId, setActiveCarId] = useState(null);
  const [showCarSheet, setShowCarSheet] = useState(false);
  const [showAddCarModal, setShowAddCarModal] = useState(false);
  const [carBrand, setCarBrand] = useState('Fiat');
  const [carModel, setCarModel] = useState('');
  const [carYear, setCarYear] = useState('2022');

  // Filtros e Scanner
  const [selectedBrand, setSelectedBrand] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [scanMode, setScanMode] = useState('photo');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState(null);

  const activeCar = useMemo(() => cars.find((c) => c.id === activeCarId) || cars[0] || null, [cars, activeCarId]);
  const activeCarLabel = activeCar ? `${activeCar.montadora} ${activeCar.modelo}` : 'Nenhum veículo';

  // Carrega catálogo público de peças do Supabase
  useEffect(() => {
    const loadParts = async () => {
      const { data, error } = await supabase.from('pecas').select('*').order('created_at', { ascending: false });
      if (!error && data) setParts(data);
    };
    loadParts();
  }, []);

  // Sessão e retorno OAuth Google
  useEffect(() => {
    let mounted = true;
    const handleSession = async (s) => {
      if (!mounted || !s?.user) return;
      setSession(s);
      setUser(s.user);
      await checkUserGarage(s.user.id);
      if (mounted) setOauthProcessing(false);
    };

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return;
      if (s?.user) handleSession(s);
      else if (!window.location.hash.includes('access_token') && !window.location.search.includes('code=')) {
        setOauthProcessing(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      if (!mounted) return;
      if (s?.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED')) {
        handleSession(s);
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setCars([]);
        setActiveCarId(null);
        setOauthProcessing(false);
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const checkUserGarage = async (userId) => {
    setGlobalLoading(true);
    try {
      const { data, error } = await supabase
        .from('veiculos_garagem')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (data?.length > 0) {
        setCars(data);
        setActiveCarId(data[0].id);
        setScreen('app');
      } else {
        setCars([]);
        setScreen('first-car');
      }
    } catch (err) {
      showToast(err.message || 'Erro ao carregar garagem.', 'error');
      setScreen('first-car');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
      if (error) throw error;
      setSession(data.session);
      setUser(data.user);
      await checkUserGarage(data.user.id);
    } catch (err) {
      showToast(err.message || 'Erro ao entrar.', 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (regPhone.length !== 11) return showToast('Informe um telefone com 11 dígitos.', 'error');
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: regEmail.trim(),
        password: regPassword,
        options: { data: { nome_completo: regName.trim(), telefone: regPhone, perfil_uso: regRole } },
      });
      if (error) throw error;
      showToast('Conta criada com sucesso!');
      if (data?.user) {
        setSession(data.session);
        setUser(data.user);
        setScreen('first-car');
      }
    } catch (err) {
      showToast(err.message || 'Erro ao cadastrar.', 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (err) {
      showToast(err.message || 'Erro ao conectar com Google.', 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveCar = async (e, isOnboarding = false) => {
    e.preventDefault();
    if (!session?.user) return showToast('Sessão expirada.', 'error');
    setAuthLoading(true);
    try {
      const { data, error } = await supabase
        .from('veiculos_garagem')
        .insert([{ user_id: session.user.id, montadora: carBrand, modelo: carModel.trim(), ano: parseInt(carYear, 10) }])
        .select()
        .single();
      if (error) throw error;
      setCars((prev) => [data, ...prev]);
      setActiveCarId(data.id);
      setCarModel('');
      showToast(`${data.montadora} ${data.modelo} salvo na garagem!`);
      if (isOnboarding) { setScreen('app'); setActiveTab('home'); } else setShowAddCarModal(false);
    } catch (err) {
      showToast(err.message || 'Erro ao salvar veículo.', 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setScreen('login');
    showToast('Você saiu da sua conta.');
  };

  const handleSimulateScan = async () => {
    setScanLoading(true);
    setScanResult(null);
    setTimeout(async () => {
      const result = scanMode === 'photo'
        ? { nome: 'Pastilha de Freio Dianteira', codigo_oem: '77365481', categoria: 'Freios', tier: 'Pro' }
        : { nome: 'Filtro de Óleo Sintético', codigo_oem: '55230822', categoria: 'Filtros', tier: 'Free' };
      setScanResult(result);
      setScanLoading(false);
      showToast('Peça identificada!');
      if (session?.user) {
        await supabase.from('escaneamentos').insert([{
          user_id: session.user.id,
          veiculo_id: activeCar?.id || null,
          peca_nome: result.nome,
          codigo_oem: result.codigo_oem,
          modo: scanMode,
        }]);
      }
    }, 800);
  };

  const filteredHomeParts = useMemo(
    () => (selectedBrand ? parts.filter((p) => p.montadora === selectedBrand) : parts.slice(0, 4)),
    [parts, selectedBrand]
  );

  const filteredExploreParts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return parts.filter((p) => {
      const matchCat = selectedCategory === 'Todas' || p.categoria === selectedCategory;
      const matchQ = !q || p.nome.toLowerCase().includes(q) || p.codigo_oem.toLowerCase().includes(q) || p.montadora.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [parts, selectedCategory, searchQuery]);

  const userName = user?.user_metadata?.nome_completo || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Visitante';
  const userInitials = userName.split(' ').filter(Boolean).slice(0, 2).map((n) => n[0].toUpperCase()).join('');

  return (
    <div className="min-h-screen w-full bg-[#EEF0F3] flex items-center justify-center sm:py-6 text-[#111111]">
      <div className="relative w-full sm:max-w-[430px] h-[100dvh] sm:h-[860px] bg-white sm:rounded-[38px] sm:border-[6px] sm:border-[#111111] sm:shadow-2xl overflow-hidden flex flex-col">
        {toast && (
          <div className={`absolute top-5 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-full text-[13px] font-semibold shadow-lg whitespace-nowrap flex items-center gap-2 ${toast.type === 'error' ? 'bg-[#DC2626] text-white' : 'bg-[#111111] text-white'}`}>
            {toast.type === 'error' && <AlertCircle size={15} />}
            <span>{toast.msg}</span>
          </div>
        )}

        {screen === 'onboarding' && (
          <section className="flex-1 flex flex-col justify-between px-6 pt-12 pb-8 bg-white">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#DC2626] flex items-center justify-center text-white"><Car size={20} /></div>
              <span className="font-extrabold text-xl">PADCAR<span className="text-[#DC2626]">'S</span></span>
            </div>
            <div className="text-center my-auto py-6">
              <h1 className="text-[28px] font-extrabold leading-tight mb-3">Sua garagem e suas peças em um só lugar</h1>
              <p className="text-[15px] text-[#6B7280]">Identifique peças por foto ou código OEM e confira compatibilidade real.</p>
            </div>
            <div className="space-y-3">
              <button onClick={() => setScreen('login')} className="w-full h-[52px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold">Começar</button>
              <button onClick={() => setScreen('login')} className="w-full py-2 text-sm text-[#6B7280]">Já tem conta? <span className="font-bold text-[#DC2626]">Entrar</span></button>
            </div>
          </section>
        )}

        {screen === 'login' && (
          <section className="flex-1 flex flex-col justify-between px-6 pt-8 pb-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between mb-8">
                <button onClick={() => setScreen('onboarding')} className="w-10 h-10 rounded-full bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-center"><ChevronLeft size={20} /></button>
                <span className="font-extrabold text-lg">PADCAR<span className="text-[#DC2626]">'S</span></span>
                <div className="w-10" />
              </div>
              <h1 className="text-[26px] font-extrabold mb-1">Bem-vindo de volta</h1>
              <p className="text-[14px] text-[#6B7280] mb-6">Entre com sua conta do Supabase.</p>
              <form onSubmit={handleLogin} className="space-y-4">
                <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="E-mail" className="w-full h-[48px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
                <div className="relative">
                  <input type={showLoginPwd ? 'text' : 'password'} required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Senha" className="w-full h-[48px] pl-4 pr-11 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
                  <button type="button" onClick={() => setShowLoginPwd(!showLoginPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280]">{showLoginPwd ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
                <button type="submit" disabled={authLoading} className="w-full h-[52px] rounded-xl bg-[#DC2626] text-white font-semibold flex items-center justify-center gap-2">
                  {authLoading && <Loader2 size={18} className="animate-spin" />} Entrar
                </button>
              </form>
              <div className="flex items-center gap-3 my-6"><div className="flex-1 h-px bg-[#E5E7EB]" /><span className="text-xs text-[#6B7280]">OU</span><div className="flex-1 h-px bg-[#E5E7EB]" /></div>
              <button onClick={handleGoogleAuth} className="w-full h-[50px] rounded-xl bg-white border border-[#E5E7EB] font-semibold text-[14px] flex items-center justify-center gap-2">Continuar com Google</button>
            </div>
            <p className="text-center text-[13px] text-[#6B7280] pt-6">Não tem conta? <button onClick={() => setScreen('register')} className="font-bold text-[#DC2626]">Cadastre-se</button></p>
          </section>
        )}

        {screen === 'register' && (
          <section className="flex-1 flex flex-col px-6 pt-8 pb-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <button onClick={() => setScreen('login')} className="w-10 h-10 rounded-full bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-center"><ChevronLeft size={20} /></button>
              <span className="text-[13px] font-bold text-[#6B7280] uppercase">Criar Conta</span>
              <div className="w-10" />
            </div>
            <form onSubmit={handleRegister} className="space-y-3.5">
              <input type="text" required value={regName} onChange={(e) => setRegName(e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s]/g, ''))} placeholder="Nome completo (apenas letras)" className="w-full h-[46px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
              <input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="E-mail" className="w-full h-[46px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
              <input type="tel" required value={regPhone} onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="Telefone (11 dígitos, só números)" className="w-full h-[46px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
              <div className="grid grid-cols-2 gap-2">
                {['Motorista / Entusiasta', 'Mecânico / Oficina'].map((role) => (
                  <button key={role} type="button" onClick={() => setRegRole(role)} className={`h-11 px-2 rounded-xl border text-[12px] font-bold ${regRole === role ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]' : 'border-[#E5E7EB] bg-[#F8F9FA] text-[#6B7280]'}`}>{role}</button>
                ))}
              </div>
              <div className="relative">
                <input type={showRegPwd ? 'text' : 'password'} required minLength={6} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="Senha (mín. 6 caracteres)" className="w-full h-[46px] pl-4 pr-11 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
                <button type="button" onClick={() => setShowRegPwd(!showRegPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280]">{showRegPwd ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              <button type="submit" disabled={authLoading} className="w-full h-[52px] rounded-xl bg-[#DC2626] text-white font-semibold flex items-center justify-center gap-2">
                {authLoading && <Loader2 size={18} className="animate-spin" />} Criar Conta
              </button>
            </form>
          </section>
        )}

        {screen === 'first-car' && (
          <section className="flex-1 flex flex-col justify-between px-6 pt-12 pb-8 overflow-y-auto">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] flex items-center justify-center text-[#DC2626] mb-5"><Car size={28} /></div>
              <h1 className="text-[24px] font-extrabold mb-1">Cadastre seu primeiro carro</h1>
              <p className="text-[14px] text-[#6B7280] mb-6">Salvo direto na tabela veiculos_garagem.</p>
              <form onSubmit={(e) => handleSaveCar(e, true)} className="space-y-4">
                <select value={carBrand} onChange={(e) => setCarBrand(e.target.value)} className="w-full h-[48px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
                  {BRANDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
                <input type="text" required value={carModel} onChange={(e) => setCarModel(e.target.value)} placeholder="Modelo (ex: Punto 1.4)" className="w-full h-[48px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]" />
                <input type="number" required min={1950} max={2030} value={carYear} onChange={(e) => setCarYear(e.target.value)} className="w-full h-[48px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]" />
                <button type="submit" disabled={authLoading} className="w-full h-[52px] rounded-xl bg-[#DC2626] text-white font-semibold flex items-center justify-center gap-2">
                  {authLoading && <Loader2 size={18} className="animate-spin" />} Salvar e Entrar
                </button>
              </form>
            </div>
            <button onClick={handleLogout} className="py-3 text-[13px] font-semibold text-[#6B7280]">Sair da conta</button>
          </section>
        )}

        {screen === 'app' && (
          <>
            <main className="flex-1 overflow-y-auto pb-24 px-5 pt-5">
              {activeTab === 'home' && (
                <div className="space-y-6">
                  <header className="flex items-center justify-between">
                    <button onClick={() => setShowCarSheet(true)} className="flex items-center gap-2.5 text-left">
                      <div className="w-10 h-10 rounded-full bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-center"><Car size={20} /></div>
                      <div>
                        <p className="text-[11px] uppercase text-[#6B7280] font-semibold">Garagem ativa</p>
                        <div className="flex items-center gap-1 font-bold text-[15px]">{activeCarLabel} <ChevronDown size={15} /></div>
                      </div>
                    </button>
                    <button onClick={() => showToast('1 alerta de revisão preventiva.')} className="relative w-10 h-10 rounded-full bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-center">
                      <Bell size={19} /><span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#DC2626]" />
                    </button>
                  </header>

                  <div className="flex gap-2.5">
                    <div className="flex-1 relative">
                      <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]" />
                      <input type="text" placeholder="Buscar peça ou código OEM..." onKeyDown={(e) => { if (e.key === 'Enter') { setSearchQuery(e.target.value); setActiveTab('explore'); } }} className="w-full h-[46px] pl-10 pr-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
                    </div>
                    <button onClick={() => { setScanMode('photo'); setActiveTab('scan'); }} className="w-[46px] h-[46px] rounded-xl bg-[#DC2626] text-white flex items-center justify-center"><Camera size={20} /></button>
                  </div>

                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {BRANDS.map((b) => (
                      <button key={b.id} onClick={() => setSelectedBrand(selectedBrand === b.id ? null : b.id)} className="flex flex-col items-center gap-1.5 shrink-0">
                        <div className={`w-14 h-14 rounded-full flex items-center justify-center border ${selectedBrand === b.id ? 'bg-[#FEF2F2] border-[#DC2626] text-[#DC2626]' : 'bg-[#F8F9FA] border-[#E5E7EB]'}`}><span className="text-[11px] font-extrabold">{b.abbr}</span></div>
                        <span className="text-[11px] font-semibold text-[#6B7280]">{b.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    {[
                      { label: 'Scanner', icon: ScanLine, fn: () => { setScanMode('photo'); setActiveTab('scan'); } },
                      { label: 'OEM', icon: Barcode, fn: () => { setScanMode('oem'); setActiveTab('scan'); } },
                      { label: 'Diagnóstico', icon: Activity, fn: () => showToast(`Diagnóstico pronto para ${activeCarLabel}`) },
                      { label: 'Garagem', icon: Warehouse, fn: () => setActiveTab('garage') },
                    ].map(({ label, icon: Icon, fn }) => (
                      <button key={label} onClick={fn} className="flex flex-col items-center gap-1.5">
                        <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center"><Icon size={22} /></div>
                        <span className="text-[11px] font-semibold">{label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h2 className="text-[16px] font-bold">Peças Recentes</h2>
                      <button onClick={() => setActiveTab('explore')} className="text-[13px] font-semibold text-[#DC2626]">Ver todas</button>
                    </div>
                    {filteredHomeParts.map((p) => (
                      <div key={p.id} className="rounded-2xl border border-[#E5E7EB] p-3.5 flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#F8F9FA] flex items-center justify-center"><Car size={20} /></div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between gap-2">
                            <h3 className="text-[14px] font-bold truncate">{p.nome}</h3>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${p.tier === 'Pro' ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#F3F4F6] text-[#374151]'}`}>{p.tier}</span>
                          </div>
                          <p className="text-[12px] text-[#6B7280]">OEM {p.codigo_oem} • {p.categoria}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'explore' && (
                <div className="space-y-4">
                  <h1 className="text-[22px] font-extrabold">Explorar Peças</h1>
                  <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Filtrar por nome, marca ou OEM..." className="w-full h-[46px] px-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[14px]" />
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {CATEGORIES.map((c) => (
                      <button key={c} onClick={() => setSelectedCategory(c)} className={`px-4 h-9 rounded-full text-[13px] font-semibold border shrink-0 ${selectedCategory === c ? 'bg-[#DC2626] border-[#DC2626] text-white' : 'bg-[#F8F9FA] border-[#E5E7EB]'}`}>{c}</button>
                    ))}
                  </div>
                  <div className="space-y-3">
                    {filteredExploreParts.map((p) => (
                      <div key={p.id} className="rounded-2xl border border-[#E5E7EB] p-3.5 flex justify-between items-center">
                        <div>
                          <h3 className="text-[14px] font-bold">{p.nome}</h3>
                          <p className="text-[12px] text-[#6B7280]">OEM {p.codigo_oem} • {p.montadora}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${p.tier === 'Pro' ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#F3F4F6] text-[#374151]'}`}>{p.tier}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'scan' && (
                <div className="space-y-5 text-center">
                  <h1 className="text-[20px] font-extrabold">Scanner Inteligente</h1>
                  <div className="bg-[#F8F9FA] p-1 rounded-full border grid grid-cols-2">
                    <button onClick={() => setScanMode('photo')} className={`h-10 rounded-full text-[13px] font-semibold ${scanMode === 'photo' ? 'bg-white shadow-sm' : 'text-[#6B7280]'}`}>Foto</button>
                    <button onClick={() => setScanMode('oem')} className={`h-10 rounded-full text-[13px] font-semibold ${scanMode === 'oem' ? 'bg-white shadow-sm' : 'text-[#6B7280]'}`}>Código OEM</button>
                  </div>
                  <div className="aspect-square rounded-[24px] bg-[#141416] flex flex-col items-center justify-center text-white">
                    {scanMode === 'photo' ? <Camera size={42} /> : <Barcode size={42} />}
                    <p className="text-[12px] text-white/75 mt-3">Aponte para a peça ou código OEM</p>
                  </div>
                  <button onClick={handleSimulateScan} disabled={scanLoading} className="w-full h-[52px] rounded-xl bg-[#DC2626] text-white font-semibold flex items-center justify-center gap-2">
                    {scanLoading ? <Loader2 size={18} className="animate-spin" /> : <ScanLine size={18} />}
                    {scanLoading ? 'Analisando...' : 'Escanear Agora'}
                  </button>
                  {scanResult && (
                    <div className="rounded-2xl bg-[#F8F9FA] border p-4 text-left">
                      <span className="text-[11px] font-bold text-emerald-700 uppercase">Salvo em escaneamentos</span>
                      <h3 className="font-bold text-[15px]">{scanResult.nome}</h3>
                      <p className="text-[12px] text-[#6B7280]">OEM {scanResult.codigo_oem} • {scanResult.categoria}</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'garage' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h1 className="text-[22px] font-extrabold">Minha Garagem</h1>
                    <button onClick={() => setShowAddCarModal(true)} className="h-10 px-3.5 rounded-xl bg-[#DC2626] text-white text-[13px] font-semibold flex items-center gap-1"><Plus size={16} /> Novo</button>
                  </div>
                  {cars.map((car) => (
                    <div key={car.id} onClick={() => setActiveCarId(car.id)} className={`cursor-pointer rounded-2xl p-4 border flex justify-between items-center ${car.id === activeCarId ? 'bg-[#FEF2F2] border-[#DC2626]' : 'bg-white border-[#E5E7EB]'}`}>
                      <div>
                        <h3 className="font-bold">{car.montadora} {car.modelo}</h3>
                        <p className="text-[12px] text-[#6B7280]">Ano {car.ano}</p>
                      </div>
                      {car.id === activeCarId && <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-[#DC2626] text-white">Ativo</span>}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'profile' && (
                <div className="space-y-5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-full bg-[#F8F9FA] border flex items-center justify-center font-extrabold text-xl">{userInitials}</div>
                    <div>
                      <h1 className="text-[20px] font-extrabold">{userName}</h1>
                      <p className="text-[13px] text-[#6B7280]">{user?.email}</p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white border divide-y overflow-hidden">
                    <button onClick={() => showToast('Histórico em breve')} className="w-full px-4 py-3.5 flex justify-between items-center"><span className="flex items-center gap-2 text-[14px]"><Clock size={18} /> Histórico</span><ChevronRight size={16} /></button>
                    <button onClick={handleLogout} className="w-full px-4 py-3.5 flex justify-between items-center text-[#DC2626] font-semibold"><span className="flex items-center gap-2 text-[14px]"><LogOut size={18} /> Sair da conta</span><ChevronRight size={16} /></button>
                  </div>
                </div>
              )}
            </main>

            <nav className="absolute bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E5E7EB] h-[72px] px-2 flex items-center justify-around">
              <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1 w-14 ${activeTab === 'home' ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}><Home size={21} /><span className="text-[11px] font-semibold">Início</span></button>
              <button onClick={() => setActiveTab('explore')} className={`flex flex-col items-center gap-1 w-14 ${activeTab === 'explore' ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}><Compass size={21} /><span className="text-[11px] font-semibold">Explorar</span></button>
              <div className="-mt-7 flex flex-col items-center">
                <button onClick={() => setActiveTab('scan')} className="w-[56px] h-[56px] rounded-full bg-[#DC2626] text-white border-[4px] border-white shadow-lg flex items-center justify-center"><ScanLine size={24} /></button>
                <span className="text-[10px] font-bold mt-1">Escanear</span>
              </div>
              <button onClick={() => setActiveTab('garage')} className={`flex flex-col items-center gap-1 w-14 ${activeTab === 'garage' ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}><Warehouse size={21} /><span className="text-[11px] font-semibold">Garagem</span></button>
              <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 w-14 ${activeTab === 'profile' ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}><User size={21} /><span className="text-[11px] font-semibold">Perfil</span></button>
            </nav>
          </>
        )}

        {(oauthProcessing || globalLoading) && (
          <div className="absolute inset-0 z-[75] bg-white/95 flex flex-col items-center justify-center gap-2">
            <Loader2 size={28} className="animate-spin text-[#DC2626]" />
            <p className="text-[14px] font-bold">{oauthProcessing ? 'Autenticando com Google...' : 'Carregando garagem...'}</p>
          </div>
        )}

        {showCarSheet && (
          <div onClick={() => setShowCarSheet(false)} className="absolute inset-0 z-50 bg-black/40 flex items-end">
            <div onClick={(e) => e.stopPropagation()} className="w-full bg-white rounded-t-[26px] p-5 space-y-3">
              <div className="flex justify-between items-center"><h3 className="font-extrabold">Selecionar veículo</h3><button onClick={() => setShowCarSheet(false)}><X size={18} /></button></div>
              {cars.map((c) => (
                <button key={c.id} onClick={() => { setActiveCarId(c.id); setShowCarSheet(false); }} className={`w-full p-3 rounded-xl border flex justify-between items-center ${c.id === activeCarId ? 'bg-[#FEF2F2] border-[#DC2626]' : 'bg-[#F8F9FA]'}`}>
                  <span className="font-bold text-[14px]">{c.montadora} {c.modelo} ({c.ano})</span>
                  {c.id === activeCarId && <Check size={16} className="text-[#DC2626]" />}
                </button>
              ))}
              <button onClick={() => { setShowCarSheet(false); setShowAddCarModal(true); }} className="w-full h-11 rounded-xl bg-[#FEF2F2] text-[#DC2626] font-semibold">Adicionar veículo</button>
            </div>
          </div>
        )}

        {showAddCarModal && (
          <div onClick={() => setShowAddCarModal(false)} className="absolute inset-0 z-[70] bg-black/45 flex items-center justify-center p-5">
            <div onClick={(e) => e.stopPropagation()} className="w-full bg-white rounded-[22px] p-5 space-y-3">
              <div className="flex justify-between items-center"><h3 className="font-extrabold">Novo veículo</h3><button onClick={() => setShowAddCarModal(false)}><X size={18} /></button></div>
              <form onSubmit={(e) => handleSaveCar(e, false)} className="space-y-3">
                <select value={carBrand} onChange={(e) => setCarBrand(e.target.value)} className="w-full h-11 px-3 rounded-xl bg-[#F8F9FA] border">
                  {BRANDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
                <input type="text" required value={carModel} onChange={(e) => setCarModel(e.target.value)} placeholder="Modelo" className="w-full h-11 px-3 rounded-xl bg-[#F8F9FA] border" />
                <input type="number" required min={1950} max={2030} value={carYear} onChange={(e) => setCarYear(e.target.value)} className="w-full h-11 px-3 rounded-xl bg-[#F8F9FA] border" />
                <button type="submit" disabled={authLoading} className="w-full h-12 rounded-xl bg-[#DC2626] text-white font-semibold">Salvar na Garagem</button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
