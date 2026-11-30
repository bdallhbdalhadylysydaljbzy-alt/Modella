import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine, ArrowLeft, ArrowUpFromLine, Check, ChevronDown, CircleHelp,
  Clock3, CloudUpload, Crown, FileImage, Grid2X2, ImagePlus, Images, Info,
  LogOut, Menu, MoreHorizontal, Plus, RefreshCw, Settings2, ShieldCheck,
  Sparkles, Trash2, Upload, WandSparkles, X,
} from 'lucide-react';
import { trpc } from './trpc';
import type { Design, Pose, Style } from '../../shared/types';

type Section = 'studio' | 'archive';
type ModelKey = 'model-01' | 'model-02' | 'model-03';

const models: { id: ModelKey; name: string; note: string; shape: string }[] = [
  { id: 'model-01', name: 'لينا', note: 'إطلالة عصرية', shape: 'model-sand' },
  { id: 'model-02', name: 'ميرا', note: 'ستايل تحريري', shape: 'model-rose' },
  { id: 'model-03', name: 'آدم', note: 'كاجوال أنيق', shape: 'model-olive' },
];
const poses: { id: Pose; title: string; sub: string; mark: string }[] = [
  { id: 'front', title: 'أمامية', sub: 'وقفة كاملة', mark: '01' },
  { id: 'walk', title: 'خطوة', sub: 'حركة طبيعية', mark: '02' },
  { id: 'side', title: 'جانبية', sub: 'التفاتة هادئة', mark: '03' },
  { id: 'selfie', title: 'سيلفي', sub: 'أسلوب المؤثرة', mark: '04' },
];
const styles: { id: Style; title: string; sub: string }[] = [
  { id: 'editorial', title: 'تحريري', sub: 'لقطة مجلة أزياء' },
  { id: 'clean', title: 'استوديو', sub: 'خلفية هادئة' },
  { id: 'street', title: 'شارع', sub: 'طابع يومي' },
];

function Logo() {
  return <div className="brand-lockup"><span className="brand-dot" /><span>Modella</span><span className="brand-edition">STUDIO</span></div>;
}

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const login = trpc.auth.login.useMutation({
    onSuccess: ({ token }) => { localStorage.setItem('modella-token', token); onLogin(); },
    onError: (e) => { setError(e.message || 'تعذر تسجيل الدخول.'); setBusy(false); },
  });
  return (
    <main className="login-screen">
      <div className="login-top"><Logo /><span className="eyebrow">PRIVATE FASHION LAB · 2026</span></div>
      <section className="login-panel">
        <div className="login-orbit"><div className="orbit-ring" /><div className="orbit-dot" /><Sparkles size={26} strokeWidth={1.4} /></div>
        <p className="eyebrow">مساحة عملك الخاصة</p>
        <h1>مرحبًا بك<br /><span>في الاستوديو.</span></h1>
        <p className="login-copy">مساحة هادئة لتحويل قطعك إلى صور أزياء جاهزة للعرض.</p>
        <form onSubmit={(e) => { e.preventDefault(); setBusy(true); setError(''); login.mutate({ password }); }}>
          <label className="field-label" htmlFor="password">كلمة مرور الاستوديو</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="أدخل كلمة المرور" autoComplete="current-password" />
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button login-button" disabled={!password || busy} type="submit">{busy ? 'جارٍ الدخول…' : 'دخول إلى الاستوديو'}<ArrowLeft size={17} /></button>
        </form>
        <div className="login-safe"><ShieldCheck size={15} /> جلسة خاصة · دخول محمي</div>
      </section>
      <div className="login-foot"><span>من القطعة إلى اللقطة</span><span>© MODELLA</span></div>
    </main>
  );
}

function App() {
  const [section, setSection] = useState<Section>('studio');
  const [model, setModel] = useState<ModelKey>('model-01');
  const [pose, setPose] = useState<Pose>('front');
  const [style, setStyle] = useState<Style>('editorial');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState('');
  const [category, setCategory] = useState<'tops' | 'bottoms' | 'one-pieces'>('tops');
  const [busyUpload, setBusyUpload] = useState(false);
  const [notice, setNotice] = useState<{ type: 'good' | 'warn' | 'bad'; text: string } | null>(null);
  const [currentDesign, setCurrentDesign] = useState<Design | null>(null);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const personInputRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery(undefined, { retry: false, enabled: Boolean(localStorage.getItem('modella-token')) });
  const history = trpc.studio.list.useQuery(undefined, { retry: false, enabled: Boolean(me.data) });
  const generate = trpc.studio.generate.useMutation({
    onSuccess: () => { utils.studio.list.invalidate(); setNotice({ type: 'good', text: 'اكتمل إنشاء الصورة.' }); },
    onError: (e) => { utils.studio.list.invalidate(); setNotice({ type: 'warn', text: e.message || 'لم يكتمل التوليد.' }); },
  });

  useEffect(() => {
    if (me.error) localStorage.removeItem('modella-token');
  }, [me.error]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); if (personPreview) URL.revokeObjectURL(personPreview); }, [preview, personPreview]);

  const designs = history.data || [];
  const completedCount = designs.filter((item) => item.status === 'completed').length;
  const latestDesigns = useMemo(() => designs.slice(0, 5), [designs]);

  if (!localStorage.getItem('modella-token') || (!me.data && !me.isLoading)) {
    return <LoginScreen onLogin={() => { me.refetch(); }} />;
  }
  if (me.isLoading && !me.data) return <div className="boot-screen"><Logo /><span className="loader" /></div>;

  function chooseFile(next: File | undefined) {
    if (!next) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) {
      setNotice({ type: 'bad', text: 'صيغة الصورة غير مدعومة. اختر JPG أو PNG أو WebP.' }); return;
    }
    if (next.size > 12 * 1024 * 1024) {
      setNotice({ type: 'bad', text: 'حجم الصورة أكبر من 12 ميغابايت.' }); return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setCurrentDesign(null);
    setNotice(null);
  }

  async function uploadAndGenerate() {
    if (!file) { inputRef.current?.click(); return; }
    setBusyUpload(true); setNotice(null);
    try {
      const form = new FormData();
      if (!personFile) { setBusyUpload(false); setNotice({ type: 'bad', text: 'أضف صورة الشخص/العارضة أولًا حتى يتمكن المحرك من تركيب الملابس.' }); return; }
    form.append('garment', file);
    form.append('person', personFile);
    form.append('category', category);
      form.append('modelId', model);
      form.append('pose', pose);
      form.append('style', style);
      const response = await fetch('/api/upload', {
        method: 'POST', body: form,
        headers: { 'x-modella-session': localStorage.getItem('modella-token') || '' },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'تعذر رفع الصورة.');
      setCurrentDesign(payload.design as Design);
      await utils.studio.list.invalidate();
      setBusyUpload(false);
      generate.mutate({ designId: payload.design.id });
    } catch (e) {
      setBusyUpload(false);
      setNotice({ type: 'bad', text: e instanceof Error ? e.message : 'حدث خطأ أثناء رفع الصورة.' });
    }
  }

  function resetStudio() {
    setFile(null); setPersonFile(null); setPersonPreview(''); setCurrentDesign(null); setNotice(null);
    if (preview) URL.revokeObjectURL(preview);
    if (inputRef.current) inputRef.current.value = '';
    setPreview('');
  }

  async function logout() {
    try { await utils.client.auth.logout.mutate(); } catch { /* clear local session even if the API is unavailable */ }
    localStorage.removeItem('modella-token');
    window.location.reload();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand"><Logo /><span className="topbar-divider" /><span className="topbar-caption">مساحة الإبداع</span></div>
        <nav className="main-nav">
          <button className={section === 'studio' ? 'nav-link active' : 'nav-link'} onClick={() => setSection('studio')}>الاستوديو</button>
          <button className={section === 'archive' ? 'nav-link active' : 'nav-link'} onClick={() => setSection('archive')}>الأرشيف <span className="nav-count">{designs.length}</span></button>
        </nav>
        <div className="topbar-actions">
          <span className="service-indicator"><i /> وضع التخزين المحلي</span>
          <button className="icon-button" title="تسجيل الخروج" onClick={logout}><LogOut size={17} /></button>
          <button className="mobile-menu icon-button" onClick={() => setShowMobileNav(!showMobileNav)}><Menu size={18} /></button>
        </div>
      </header>

      {showMobileNav && <div className="mobile-nav"><button onClick={() => { setSection('studio'); setShowMobileNav(false); }}>الاستوديو</button><button onClick={() => { setSection('archive'); setShowMobileNav(false); }}>الأرشيف</button></div>}

      <div className="workspace">
        <aside className="rail">
          <div className="rail-index"><span>01</span><i /></div>
          <button className={section === 'studio' ? 'rail-button selected' : 'rail-button'} onClick={() => setSection('studio')} title="الاستوديو"><WandSparkles size={18} /></button>
          <button className={section === 'archive' ? 'rail-button selected' : 'rail-button'} onClick={() => setSection('archive')} title="الأرشيف"><Images size={18} /></button>
          <div className="rail-bottom"><button className="rail-button" title="المساعدة" onClick={() => setNotice({ type: 'warn', text: 'للمساعدة راجع ملف README المرفق مع المشروع.' })}><CircleHelp size={18} /></button><span>MMXXVI</span></div>
        </aside>

        <main className="main-content">
          {section === 'studio' ? (
            <>
              <section className="page-heading">
                <div><p className="eyebrow">THE VIRTUAL FITTING ROOM <span>·</span> 01 / STUDIO</p><h1>من القطعة <em>إلى اللقطة.</em></h1><p className="page-subtitle">مساحة واحدة. احتمالات لا نهائية. ابدأ بصورة قطعتك ودع التفاصيل تتشكل.</p></div>
                <div className="heading-side"><span className="heading-number">01</span><span className="heading-caption">CREATE<br />YOUR LOOK</span></div>
              </section>

              <div className="studio-grid">
                <section className="control-column">
                  <div className="step-heading"><span className="step-number">01</span><div><h2>صورة القطعة</h2><p>ابدأ بصورة واضحة للملابس</p></div><button className="help-tip" title="صورة أمامية بإضاءة واضحة تعطي نتيجة أفضل"><Info size={15} /></button></div>
                  <div className={preview ? 'upload-zone has-image' : 'upload-zone'} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }} onClick={() => inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}>
                    <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => chooseFile(e.target.files?.[0])} />
                    {preview ? <><img src={preview} className="garment-preview" alt="معاينة القطعة" /><div className="image-overlay"><span><RefreshCw size={14} /> تغيير الصورة</span></div><button className="remove-image" onClick={(e) => { e.stopPropagation(); resetStudio(); }} title="إزالة الصورة"><X size={15} /></button><div className="file-chip"><FileImage size={13} />{file?.name}</div></> : <><div className="upload-symbol"><CloudUpload size={23} strokeWidth={1.5} /></div><strong>اسحب الصورة إلى هنا</strong><span className="upload-or">أو</span><span className="upload-choose">اختر صورة من جهازك <ArrowUpFromLine size={14} /></span><small>JPG / PNG / WEBP · حتى 12 MB</small></>}
                  </div>

                  <div className="section-rule" />
                  <div className="step-heading"><span className="step-number">02</span><div><h2>صورة الشخص</h2><p>المحرك يحتاج صورة واضحة للشخص المراد تجربة الملابس عليه</p></div></div>
                  <div className="upload-zone person-upload" onClick={() => personInputRef.current?.click()} role="button" tabIndex={0}>
                    <input ref={personInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const chosen=e.target.files?.[0]; if (!chosen) return; if (chosen.size>12*1024*1024) { setNotice({type:'bad',text:'حجم صورة الشخص أكبر من 12 ميغابايت.'}); return; } if (personPreview) URL.revokeObjectURL(personPreview); setPersonFile(chosen); setPersonPreview(URL.createObjectURL(chosen)); }} />
                    {personPreview ? <img src={personPreview} className="garment-preview" alt="صورة الشخص" /> : <><div className="upload-symbol"><ImagePlus size={23} strokeWidth={1.5} /></div><strong>أضف صورة الشخص</strong><span className="upload-choose">اختيار صورة من جهازك <ArrowUpFromLine size={14} /></span><small>صورة أمامية واضحة · JPG / PNG / WEBP</small></>}
                  </div>
                  <div className="category-selector"><label htmlFor="garment-category">نوع القطعة</label><select id="garment-category" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}><option value="tops">بلوزة / قميص / جاكيت</option><option value="bottoms">بنطال / تنورة</option><option value="one-pieces">فستان / قطعة كاملة</option></select></div>
                  <div className="section-rule" />
                  <div className="step-heading"><span className="step-number">03</span><div><h2>اختر العارضة</h2><p>حدد الشخصية المناسبة لهوية القطعة</p></div></div>
                  <div className="model-grid">
                    {models.map((item, index) => <button key={item.id} className={model === item.id ? 'model-card chosen' : 'model-card'} onClick={() => setModel(item.id)}><div className={`model-portrait ${item.shape}`}><div className="portrait-halo" /><div className="portrait-head" /><div className="portrait-neck" /><div className="portrait-body" /><span className="portrait-index">0{index + 1}</span></div><div className="model-meta"><span>{item.name}</span><small>{item.note}</small></div>{model === item.id && <span className="model-check"><Check size={12} /></span>}</button>)}
                  </div>

                  <div className="section-rule" />
                  <div className="step-heading"><span className="step-number">04</span><div><h2>الوضعية ومشهد العرض</h2><p>اختر زاوية الحركة وإحساس الصورة</p></div></div>
                  <div className="pose-grid">
                    {poses.map((item) => <button key={item.id} className={pose === item.id ? 'pose-option chosen' : 'pose-option'} onClick={() => setPose(item.id)}><span className="pose-mark">{item.mark}</span><b>{item.title}</b><small>{item.sub}</small></button>)}
                  </div>
                  <div className="style-selector">
                    <div className="style-label"><span>أسلوب الصورة</span><span>IMAGE MOOD</span></div>
                    <div className="style-options">{styles.map((item) => <button key={item.id} className={style === item.id ? 'style-option active' : 'style-option'} onClick={() => setStyle(item.id)}><span>{item.title}</span><small>{item.sub}</small>{style === item.id && <i />}</button>)}</div>
                  </div>
                  <div className="generate-wrap">
                    <button className="primary-button generate-button" onClick={uploadAndGenerate} disabled={busyUpload || generate.isPending}>{busyUpload || generate.isPending ? <><span className="button-spinner" /> {busyUpload ? 'جارٍ حفظ الصورة…' : 'جارٍ الاتصال بمحرك التوليد…'}</> : <>أنشئ صورة الأزياء <Sparkles size={17} /></>}</button>
                    <div className="generate-caption"><ShieldCheck size={14} /> يتم حفظ صورتك في أرشيف الاستوديو الخاص</div>
                  </div>
                  {notice && <div className={`notice ${notice.type}`}><Info size={16} /><span>{notice.text}</span><button onClick={() => setNotice(null)}><X size={14} /></button></div>}
                </section>

                <aside className="preview-column">
                  <div className="preview-topline"><span>LIVE PREVIEW</span><span className="live-dot" /> <span className="preview-topnote">مساحة المعاينة</span></div>
                  <div className="preview-stage">
                    <div className="stage-texture" />
                    {preview ? <div className="stage-garment"><img src={preview} alt="القطعة المحددة" /><span>GARMENT INPUT</span></div> : <div className="empty-stage"><div className="empty-frame"><div className="frame-corner corner-a" /><div className="frame-corner corner-b" /><div className="frame-corner corner-c" /><div className="frame-corner corner-d" /><div className="empty-spark"><Sparkles size={22} /></div><span>YOUR NEXT<br />CAMPAIGN</span><small>ابدأ بإضافة قطعة ملابس</small></div></div>}
                    <div className="stage-bottom"><span>MODELLA / 001</span><span>9:16 · PORTRAIT</span></div>
                  </div>
                  <div className="preview-settings"><div><span>العارضة</span><b>{models.find((item) => item.id === model)?.name}</b></div><div><span>الوضعية</span><b>{poses.find((item) => item.id === pose)?.title}</b></div><div><span>الأسلوب</span><b>{styles.find((item) => item.id === style)?.title}</b></div></div>
                  <div className="engine-card"><div className="engine-icon"><Sparkles size={17} /></div><div><b>محرك الصور</b><span>بانتظار إعداد موصل التوليد</span></div><span className="engine-state">غير متصل</span></div>
                  <div className="mini-archive-heading"><span>من الأرشيف</span><button onClick={() => setSection('archive')}>عرض الكل <ArrowLeft size={13} /></button></div>
                  {latestDesigns.length ? <div className="mini-archive">{latestDesigns.slice(0, 3).map((item) => <button className="mini-thumb" key={item.id} onClick={() => { setCurrentDesign(item); setSection('archive'); }}><img src={item.resultImage || item.originalImage} alt="تصميم محفوظ" /><span>{item.status === 'completed' ? 'مكتمل' : 'محفوظ'}</span></button>)}</div> : <div className="archive-empty-mini"><Images size={16} /><span>ستظهر تصاميمك المحفوظة هنا</span></div>}
                </aside>
              </div>
            </>
          ) : (
            <section className="archive-page">
              <div className="page-heading"><div><p className="eyebrow">YOUR COLLECTION <span>·</span> 02 / ARCHIVE</p><h1>كل لقطة <em>لها حكاية.</em></h1><p className="page-subtitle">مساحة تجمع صور القطع والتصاميم التي أنشأتها.</p></div><div className="archive-stats"><div><b>{designs.length.toString().padStart(2, '0')}</b><span>إجمالي التصاميم</span></div><div><b>{completedCount.toString().padStart(2, '0')}</b><span>نتائج مكتملة</span></div></div></div>
              {history.isLoading ? <div className="archive-loading"><span className="loader" /> جارٍ تحميل الأرشيف</div> : designs.length === 0 ? <div className="empty-archive"><div className="empty-archive-icon"><Images size={26} /></div><h2>مساحتك ما زالت فارغة.</h2><p>ارفع أول قطعة ملابس لتبدأ مجموعتك الخاصة.</p><button className="primary-button" onClick={() => setSection('studio')}>ابدأ أول تصميم <ArrowLeft size={16} /></button></div> : <div className="archive-grid">{designs.map((item) => <article className="archive-card" key={item.id}><div className="archive-image"><img src={item.resultImage || item.originalImage} alt={item.garmentName} /><span className={`status-pill ${item.status}`}>{item.status === 'completed' ? 'مكتمل' : item.status === 'failed' ? 'يحتاج إعداد المحرك' : 'الصورة محفوظة'}</span><button className="archive-more" title="التفاصيل" onClick={() => setCurrentDesign(item)}><MoreHorizontal size={18} /></button></div><div className="archive-card-meta"><div><b>{item.garmentName}</b><small>{new Date(item.createdAt).toLocaleDateString('ar')}</small></div><span>{poses.find((p) => p.id === item.pose)?.title || 'أمامية'}</span></div></article>)}</div>}
            </section>
          )}
          <footer className="page-footer"><span>MODELLA — من القطعة إلى اللقطة</span><span>صُنع بعناية <i>●</i></span></footer>
        </main>
      </div>

      {currentDesign && <div className="modal-backdrop" onClick={() => setCurrentDesign(null)}><div className="design-modal" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setCurrentDesign(null)}><X size={17} /></button><div className="modal-image"><img src={currentDesign.resultImage || currentDesign.originalImage} alt={currentDesign.garmentName} /></div><div className="modal-info"><p className="eyebrow">DESIGN DETAILS</p><h2>{currentDesign.garmentName}</h2><p>تم حفظ صورة القطعة وخيارات العرض في الأرشيف.</p><dl><div><dt>العارضة</dt><dd>{models.find((m) => m.id === currentDesign.modelId)?.name || '—'}</dd></div><div><dt>الوضعية</dt><dd>{poses.find((p) => p.id === currentDesign.pose)?.title || '—'}</dd></div><div><dt>الحالة</dt><dd>{currentDesign.status === 'completed' ? 'مكتمل' : 'صورة محفوظة'}</dd></div></dl><a className="download-link" href={currentDesign.resultImage || currentDesign.originalImage} download><ArrowDownToLine size={16} /> تنزيل الصورة</a></div></div></div>}
    </div>
  );
}

export default App;
