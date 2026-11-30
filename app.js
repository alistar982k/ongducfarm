// HÀM LẤY MÚI GIỜ CHUẨN VIỆT NAM (UTC+7) TỰ ĐỘNG CHO MỌI THIẾT BỊ ĐẢM BẢO GIỜ 24H
function getVNTime() {
    const d = new Date();
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    return new Date(utc + (3600000 * 7));
}
function getVNDateString() {
    const d = getVNTime();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function getVNDateTimeString() {
    const d = getVNTime();
    return getVNDateString() + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// HÀM ĐỊNH DẠNG THỜI GIAN THEO YÊU CẦU: Giờ - Ngày - Tháng - Năm
function getReportTimeString() {
    const d = getVNTime();
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${h}:${m} - ${dd}/${mm}/${yyyy}`;
}

// CẤU HÌNH SUPABASE
const SUPABASE_URL = 'https://ujqkqopzztpmmahhncfv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_66DBjvCveyV28GL7-9bpCA_r-5N2I1K';
let supabaseClient = null;

const DEFAULT_DRIVE_URL = 'https://script.google.com/macros/s/AKfycbxVF5Xx6Xo0bMMOE6jaTcCzuZurLHeVQPOrJlerd6h1pgXFkAwxmGTsJzeqK5skDFIe/exec';
let googleDriveScriptUrl = localStorage.getItem('ongducfarm_drive_url');
if (!googleDriveScriptUrl || googleDriveScriptUrl.trim() === '') {
    googleDriveScriptUrl = DEFAULT_DRIVE_URL;
}

if (window.supabase && typeof window.supabase.createClient === 'function') {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

let db = {
    currentUser: null, currentRole: 'owner', cropFilter: 'all', livestockFilter: 'all', aquacultureFilter: 'all', inventoryFilter: 'all', cameraFilter: 'all', cameraGridCols: 2,
    harvestFilter: 'all',
    categories: [], locations: [], batches: [], harvests: [], inventory: [], cameras: [], logs: [], tasks: [], ledger: [],
    users: [], chat_sessions: []
};

window.addEventListener('keydown', e => { if (e.key === 'Escape') closeAllModals(); });
window.addEventListener('click', e => {
    const m = ['imageLightboxModal', 'financialDetailModal', 'exportReportModal', 'cameraModal', 'batchModal', 'categoryModal', 'locationModal', 'userModal', 'driveConfigModal', 'logModal', 'confirmModal', 'inventoryModal', 'qrModal', 'taskModal', 'ledgerModal', 'harvestModal'];
    if (m.includes(e.target.id)) closeModal(e.target.id);
});
function closeAllModals() { document.querySelectorAll('[id$="Modal"]').forEach(el => el.classList.add('hidden')); }
function openModal(id) { document.getElementById(id)?.classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }

function showToast(msg, type='success') {
    const t = document.getElementById('toast'), i = document.getElementById('toastIcon');
    document.getElementById('toastMessage').innerText = msg;
    i.className = type === 'error' ? 'fa-solid fa-circle-xmark text-rose-400 text-base' : type === 'info' ? 'fa-solid fa-circle-info text-cyan-400 text-base' : 'fa-solid fa-circle-check text-emerald-400 text-base';
    t.classList.remove('translate-y-20', 'opacity-0');
    setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 3000);
}
function showConfirmModal(t, m, fn) {
    document.getElementById('confirmTitle').innerText = t; document.getElementById('confirmMessage').innerText = m;
    document.getElementById('confirmBtn').onclick = () => { fn(); closeModal('confirmModal'); };
    openModal('confirmModal');
}
function formatNumber(n) { return Number(n||0).toLocaleString('vi-VN'); }
function formatCurrency(n) { return formatNumber(n) + ' VNĐ'; }

function formatDateStandard(dStr) {
    if(!dStr) return '';
    if (dStr.length === 10 && dStr.includes('-')) {
        const parts = dStr.split('-');
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    if (dStr.includes('T')) {
        const parts = dStr.split('T');
        const dateParts = parts[0].split('-');
        const timeParts = parts[1].split(':');
        return `${timeParts[0]}:${timeParts[1]} - ${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;
    }
    let d = new Date(dStr); 
    if(isNaN(d)) return dStr;
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    const vnDate = new Date(utc + (3600000 * 7));
    const h = String(vnDate.getHours()).padStart(2,'0');
    const m = String(vnDate.getMinutes()).padStart(2,'0');
    const dd = String(vnDate.getDate()).padStart(2,'0');
    const mm = String(vnDate.getMonth()+1).padStart(2,'0');
    const yyyy = vnDate.getFullYear();
    
    return (dStr.includes('T') || dStr.length > 10) ? `${h}:${m} - ${dd}/${mm}/${yyyy}` : `${dd}/${mm}/${yyyy}`;
}

let isAuthProcessing = false;

let hasBootedFarmApp = false;

async function bootFarmApp() {
    if (hasBootedFarmApp) return;
    hasBootedFarmApp = true;

    try {
        if (!supabaseClient && window.supabase && typeof window.supabase.createClient === 'function') {
            supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        }

        loadLocalState();
        populateWeatherDropdown();

        // Báo lỗi ngay nếu Google/Supabase trả về lỗi trên thanh URL
        const urlParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace('#', ''));
        const authError = urlParams.get('error_description') || hashParams.get('error_description');
        if (authError) {
            setLoginStatus('Lỗi đăng nhập Google: ' + decodeURIComponent(authError), 'error');
            showToast('Lỗi đăng nhập Google: ' + decodeURIComponent(authError), 'error');
        }

        initAuthListener();
        initGoogleSignInButton(); // Gọi vẽ nút Google ngay lập tức

        if (supabaseClient) {
            setInterval(() => {
                // Chỉ đồng bộ ngầm khi màn hình đang mở và có mạng
                if (db.currentUser && !document.hidden && navigator.onLine) {
                    syncAllFromCloud(false);
                }
            }, 30000);

            // Khi mở lại ứng dụng trên điện thoại, tự đồng bộ ngay 1 lần
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden && db.currentUser && navigator.onLine) {
                    syncAllFromCloud(false);
                }
            });
        }

        // Theo dõi trạng thái sóng 4G / Internet ngoài vườn
        const updateNetworkBanner = () => {
            const banner = document.getElementById('offlineBanner');
            if (!banner) return;
            if (navigator.onLine) {
                banner.classList.add('hidden');
            } else {
                banner.classList.remove('hidden');
            }
        };
        window.addEventListener('online', () => {
            updateNetworkBanner();
            showToast('Đã có mạng trở lại! Đang đồng bộ dữ liệu...', 'info');
            if (db.currentUser) syncAllFromCloud(false);
        });
        window.addEventListener('offline', () => {
            updateNetworkBanner();
            showToast('Mất kết nối mạng!', 'error');
        });
        updateNetworkBanner();
    } catch (err) {
        console.error('Lỗi khởi động ứng dụng:', err);
        setLoginStatus('Lỗi khởi động ứng dụng: ' + err.message, 'error');
    }
}

let lastCloudDataSignature = '';
let isSyncingCloud = false;

// ĐỒNG BỘ SONG SONG 11 BẢNG TỪ SUPABASE CLOUD (TỐI ƯU 4G)
async function syncAllFromCloud(forceRender = true) {
    if (!supabaseClient || isSyncingCloud) return;
    isSyncingCloud = true;

    try {
        const tables = ['batches', 'categories', 'locations', 'inventory', 'users', 'cameras', 'logs', 'harvests', 'tasks', 'ledger', 'chat_sessions'];

        const results = await Promise.all(
            tables.map(table => {
                let query = supabaseClient.from(table).select('*');
                if (table === 'chat_sessions') {
                    query = query.order('created_at', { ascending: false }).limit(500);
                } else if (table === 'logs') {
                    query = query.order('log_date', { ascending: false }).limit(200);
                } else if (table === 'harvests') {
                    query = query.order('harvest_date', { ascending: false }).limit(1000);
                } else if (table === 'ledger') {
                    query = query.order('date', { ascending: false }).limit(1000);
                } else if (table === 'tasks') {
                    query = query.order('date', { ascending: false }).limit(300);
                }
                return query.then(res => ({ table, ...res }));
            })
        );

        const syncedPayload = {};
        results.forEach(({ table, data, error }) => {
            if (!error && data) {
                db[table] = data;
                syncedPayload[table] = data;
            }
        });

        // Chỉ lưu cache & vẽ lại giao diện khi dữ liệu thực sự thay đổi (tránh giật biểu đồ mỗi 30s)
        const newSignature = JSON.stringify(syncedPayload);
        if (forceRender || newSignature !== lastCloudDataSignature) {
            lastCloudDataSignature = newSignature;
            saveLocalState();
            renderAllViews();
        }
    } catch (e) {
        console.error('Lỗi đồng bộ Supabase:', e);
    } finally {
        isSyncingCloud = false;
    }
}

function loadLocalState() {
    const s = localStorage.getItem('ongducfarm_state');
    if (s) {
        try {
            const p = JSON.parse(s);
            Object.keys(db).forEach(k => {
                // Không khôi phục currentUser từ localStorage để tránh bỏ qua bước mở Dashboard
                if (k !== 'currentUser' && p[k] !== undefined) db[k] = p[k];
            });
        } catch (e) {}
    }
    db.currentUser = null;
}
function saveLocalState() {
    try {
        const latestChats = [...(db.chat_sessions || [])]
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
            .slice(0, 80);
        const latestLogs = [...(db.logs || [])]
            .sort((a, b) => new Date(b.log_date || 0) - new Date(a.log_date || 0))
            .slice(0, 100);
        const slimState = {
            ...db,
            currentUser: null,
            chat_sessions: latestChats,
            logs: latestLogs
        };
        localStorage.setItem('ongducfarm_state', JSON.stringify(slimState));
    } catch (e) {
        console.warn('Bộ nhớ cục bộ gần đầy, bỏ qua lưu cache tạm:', e);
    }
}

function setLoginStatus(msg, type = 'info') {
    const box = document.getElementById('loginStatusBox');
    if (!box) return;
    if (!msg) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.className = type === 'error'
        ? 'rounded-xl p-3 text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700 text-center'
        : 'rounded-xl p-3 text-xs font-bold bg-blue-50 border border-blue-200 text-blue-700 text-center';
    box.innerText = msg;
}

// HÀM DÙNG CHUNG ĐỂ KIỂM TRA QUYỀN & MỞ DASHBOARD
async function processAuthenticatedUser(userEmail) {
    const mainView = document.getElementById('mainView');
    const isMainVisible = mainView && !mainView.classList.contains('hidden');
    if (isMainVisible && db.currentUser && db.currentUser.email.toLowerCase() === userEmail.toLowerCase()) {
        return;
    }
    if (isAuthProcessing) return;
    isAuthProcessing = true;

    setLoginStatus(`Đã xác thực Google (${userEmail}). Đang tải dữ liệu...`, 'info');
    try {
        await fetchUserProfile(userEmail);
    } catch (err) {
        console.error('Lỗi đăng nhập:', err);
        setLoginStatus('Lỗi xử lý đăng nhập: ' + err.message, 'error');
        showLoginView();
    } finally {
        isAuthProcessing = false;
    }
}

// LẮNG NGHE TRẠNG THÁI ĐĂNG NHẬP TỪ SUPABASE
function initAuthListener() {
    if (!supabaseClient) {
        setLoginStatus('Lỗi: Không khởi tạo được Supabase Client!', 'error');
        return showLoginView();
    }

    supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || !session || !session.user) {
            db.currentUser = null;
            showLoginView();
            return;
        }

        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
            setTimeout(() => {
                if (window.location.hash) {
                    window.history.replaceState(null, '', window.location.pathname + window.location.search);
                }
                processAuthenticatedUser(session.user.email);
            }, 0);
        }
    });
}

// XỬ LÝ NÚT ĐĂNG NHẬP GOOGLE TRỰC TIẾP
const GOOGLE_CLIENT_ID = '918567613494-eamb63cuvo2o5jnuil66trj4ldnergun.apps.googleusercontent.com';
let currentRawNonce = '';
let googleInitRetries = 0;
let googleInitTimer = null;
let isGoogleBtnInitializing = false;

async function generateGoogleNonce() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const rawNonce = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce));
    const hashedNonce = Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0')).join('');
    return { rawNonce, hashedNonce };
}

async function initGoogleSignInButton() {
    const container = document.getElementById('googleBtnContainer');
    if (!container) return;

    if (window.location.protocol === 'file:') {
        setLoginStatus('Không thể chạy Google Sign-In từ file://. Hãy mở qua GitHub Pages (https://)!', 'error');
        return;
    }

    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
        googleInitRetries++;
        if (googleInitRetries > 20) {
            container.innerHTML = '';
            setLoginStatus('Không tải được nút Google (có thể do trình chặn quảng cáo ABP hoặc mất mạng). Hãy tắt ABP rồi tải lại trang!', 'error');
            return;
        }
        container.innerHTML = '<div class="text-xs text-slate-400 py-3 font-medium"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang tải nút đăng nhập Google...</div>';
        clearTimeout(googleInitTimer);
        googleInitTimer = setTimeout(initGoogleSignInButton, 300);
        return;
    }

    if (isGoogleBtnInitializing) return;
    isGoogleBtnInitializing = true;
    googleInitRetries = 0;
    clearTimeout(googleInitTimer);

    try {
        if (!window.crypto || !window.crypto.subtle) {
            throw new Error('Trình duyệt không hỗ trợ crypto.subtle (cần chạy qua HTTPS).');
        }
        const { rawNonce, hashedNonce } = await generateGoogleNonce();
        currentRawNonce = rawNonce;

        window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleGoogleCredentialResponse,
            nonce: hashedNonce,
            use_fedcm_for_prompt: false
        });

        container.innerHTML = '';
        window.google.accounts.id.renderButton(container, {
            theme: 'outline',
            size: 'large',
            type: 'standard',
            shape: 'pill',
            text: 'signin_with',
            logo_alignment: 'left',
            width: '320',
            locale: 'vi'
        });
    } catch (err) {
        console.error('Lỗi khởi tạo nút Google:', err);
        setLoginStatus('Lỗi khởi tạo nút Google: ' + err.message, 'error');
    } finally {
        isGoogleBtnInitializing = false;
    }
}

// NHẬN TOKEN TỪ GOOGLE -> ĐĂNG NHẬP SUPABASE -> MỞ THẲNG DASHBOARD
async function handleGoogleCredentialResponse(response) {
    if (!supabaseClient) return setLoginStatus('Lỗi cấu hình Supabase Client!', 'error');
    setLoginStatus('Đang xác thực tài khoản với hệ thống...', 'info');

    try {
        const { data, error } = await supabaseClient.auth.signInWithIdToken({
            provider: 'google',
            token: response.credential,
            nonce: currentRawNonce
        });

        if (error) {
            console.error('Lỗi signInWithIdToken:', error);
            setLoginStatus('Lỗi đăng nhập: ' + error.message, 'error');
            initGoogleSignInButton();
            return;
        }

        if (data && data.user && data.user.email) {
            await processAuthenticatedUser(data.user.email);
        } else {
            setLoginStatus('Không nhận được thông tin email từ Supabase!', 'error');
        }
    } catch (err) {
        console.error('Lỗi ngoại lệ khi đăng nhập:', err);
        setLoginStatus('Lỗi kết nối xác thực: ' + err.message, 'error');
        initGoogleSignInButton();
    }
}

// KIỂM TRA EMAIL TRONG BẢNG USERS
async function fetchUserProfile(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const { data: profile, error } = await supabaseClient
        .from('users')
        .select('*')
        .ilike('email', cleanEmail)
        .maybeSingle();

    if (error) {
        console.error('Lỗi đọc bảng users:', error);
        setLoginStatus(`Lỗi đọc bảng users trên Supabase: ${error.message}`, 'error');
        showToast('Không đọc được quyền từ DB!', 'error');
        await supabaseClient.auth.signOut();
        showLoginView();
        return;
    }

    if (profile) {
        setLoginStatus('');
        await loginSuccess(profile);
    } else {
        setLoginStatus(`Email "${cleanEmail}" chưa có trong bảng users của Ông Đức Farm!`, 'error');
        showToast(`Email "${cleanEmail}" chưa được cấp quyền!`, 'error');
        await supabaseClient.auth.signOut();
        showLoginView();
    }
}

function showLoginView() {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('mainView').classList.add('hidden');
    document.getElementById('mainView').classList.remove('flex');
    initGoogleSignInButton();
}

function handleLogout() {
    const mobMenu = document.getElementById('mobileMenu');
    if (mobMenu && !mobMenu.classList.contains('hidden')) toggleMobileMenu();
    openModal('logoutConfirmModal');
}

async function confirmLogout() {
    const btn = document.querySelector('#logoutConfirmModal button:last-child');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
    if (supabaseClient) {
        await supabaseClient.auth.signOut();
    }
    if (btn) btn.innerText = 'Đăng Xuất';
    db.currentUser = null;
    closeModal('logoutConfirmModal');
    showLoginView();
    showToast('Đã đăng xuất thành công!', 'info');
}

async function loginSuccess(u) {
    db.currentUser = u;
    document.getElementById('currentUserName').innerText = u.name;
    switchRole(u.role);
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('mainView').classList.remove('hidden'); 
    document.getElementById('mainView').classList.add('flex');
    
    // Kéo dữ liệu sau khi Auth thành công
    await syncAllFromCloud();

}

function applyRoleVisibility() {
    const r = db.currentRole;
    document.querySelectorAll('.owner-only, .financial-sensitive').forEach(el => {
        if (r === 'owner') el.classList.remove('hidden');
        else el.classList.add('hidden');
    });
    document.querySelectorAll('.viewer-hide').forEach(el => {
        if (r === 'viewer') el.classList.add('hidden');
        else el.classList.remove('hidden');
    });
}

function switchRole(r) {
    db.currentRole = r;
    const b = document.getElementById('currentRoleBadge');
    b.innerText = r === 'owner' ? 'Chủ Trang Trại' : r === 'worker' ? 'Quản Lý / Nhân Viên' : 'Chỉ Xem';
    b.className = `px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-bold uppercase role-badge-${r} mt-0.5 inline-block`;
    applyRoleVisibility();
}

function toggleMobileMenu() { document.getElementById('mobileMenu').classList.toggle('hidden'); }
function navigateTo(v) {
    document.querySelectorAll('.content-view').forEach(el => el.classList.add('hidden'));
    document.getElementById(`view-${v}`)?.classList.remove('hidden');
    
    // Xóa active class cho Desktop Nav
    document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.remove('bg-slate-800', 'text-emerald-400');
    });
    document.querySelectorAll(`#nav-${v}`).forEach(b => {
        b.classList.add('bg-slate-800', 'text-emerald-400');
    });

    // Xử lý active class cho Mobile Bottom Nav mới
    document.querySelectorAll('[id$="-mob"]').forEach(b => {
        b.classList.remove('text-emerald-600');
        b.classList.add('text-slate-400');
        const iconBg = b.querySelector('.nav-icon-bg');
        if(iconBg) iconBg.classList.remove('bg-emerald-50', 'text-emerald-600');
    });
    
    const mobBtn = document.getElementById(`nav-${v}-mob`);
    if(mobBtn) {
        mobBtn.classList.remove('text-slate-400');
        mobBtn.classList.add('text-emerald-600');
        const iconBg = mobBtn.querySelector('.nav-icon-bg');
        if(iconBg) iconBg.classList.add('bg-emerald-50', 'text-emerald-600');
    }

    window.scrollTo({ top: 0 });
    if(v==='dashboard') renderDashboard();
    if(v==='harvest') renderHarvests();
    if(v==='weather') loadWeatherData();
}

function renderAllViews() {
    renderDashboard(); renderCrops(); renderLivestock(); renderAquaculture(); renderInventory();
    renderTasks(); renderLogs(); renderLedger(); renderLocationsTable(); renderUsersTable(); renderCameras(); renderHarvests();
    if (typeof renderCashflow === "function") renderCashflow();
    // Khóa chặt ẩn/hiện theo vai trò cho cả các thẻ vừa render động
    applyRoleVisibility();
}

let expenseChartInst = null, profitChartInst = null;
function renderDashboard() {
    document.getElementById('statCropCount').innerText = db.batches.filter(b => b.domain === 'crop' && b.status !== 'harvested').length;
    document.getElementById('statLivestockCount').innerText = db.batches.filter(b => b.domain === 'livestock' && b.status !== 'harvested').length;
    document.getElementById('statAquacultureCount').innerText = db.batches.filter(b => b.domain === 'aquaculture' && b.status !== 'harvested').length;
    document.getElementById('statLogCount').innerText = (db.logs || []).filter(l => l.action_type !== 'AI_CHAT_HISTORY').length;

    // 1. Dòng tiền thực tế từ Sổ Quỹ (100% từ db.ledger, không cộng trùng)
    let ledgerExp = 0, ledgerInc = 0;
    (db.ledger || []).forEach(l => {
        if (l.type === 'expense') ledgerExp += Number(l.amount || 0);
        else ledgerInc += Number(l.amount || 0);
    });
    const ledgerNet = ledgerInc - ledgerExp;

    // 2. Kế hoạch các lô ĐANG nuôi trồng (khớp 100% với bảng Chi Tiết >)
    let activeBatchCost = 0, activeBatchRev = 0;
    (db.batches || []).filter(b => b.status !== 'harvested').forEach(b => {
        activeBatchCost += Number(b.total_cost || 0);
        activeBatchRev += Number(b.estimated_revenue || 0);
    });
    const activeBatchProfit = activeBatchRev - activeBatchCost;

    const elLedExp = document.getElementById('statLedgerExpense');
    const elLedInc = document.getElementById('statLedgerIncome');
    const elLedNet = document.getElementById('statLedgerNet');
    const elBatchProfit = document.getElementById('statActiveBatchProfit');

    if (elLedExp) elLedExp.innerText = formatCurrency(ledgerExp);
    if (elLedInc) elLedInc.innerText = formatCurrency(ledgerInc);
    if (elLedNet) {
        elLedNet.innerText = (ledgerNet >= 0 ? '+' : '') + formatCurrency(ledgerNet);
        elLedNet.className = `font-black ${ledgerNet >= 0 ? 'text-emerald-700' : 'text-rose-600'}`;
    }

    document.getElementById('statTotalCost').innerText = formatCurrency(activeBatchCost);
    document.getElementById('statTotalRevenue').innerText = formatCurrency(activeBatchRev);
    if (elBatchProfit) {
        elBatchProfit.innerText = (activeBatchProfit >= 0 ? '+' : '') + formatCurrency(activeBatchProfit);
        elBatchProfit.className = `font-black ${activeBatchProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`;
    }

    const lowStockDiv = document.getElementById('lowStockAlerts');
    const lowStocks = (db.inventory || []).filter(i => Number(i.quantity) < 15);
    if (lowStocks.length > 0 && db.currentRole !== 'viewer') {
        lowStockDiv.innerHTML = lowStocks.map(i => `<div class="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-center text-xs font-bold shadow-sm mb-2"><i class="fa-solid fa-triangle-exclamation text-rose-500 mr-2 text-base"></i> Cảnh báo: "${escapeHtmlText(i.name)}" sắp hết (Kho: ${i.quantity} ${escapeHtmlText(i.unit || '')}).</div>`).join('');
        lowStockDiv.classList.remove('hidden');
    } else {
        lowStockDiv.innerHTML = '';
    }

    renderCharts(activeBatchCost, ledgerExp);
}

function renderCharts(activeBatchCost, ledgerExp) {
    if (typeof Chart === 'undefined' || !document.getElementById('expenseChart')) return;
    if (expenseChartInst) expenseChartInst.destroy();
    if (profitChartInst) profitChartInst.destroy();

    expenseChartInst = new Chart(document.getElementById('expenseChart').getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: ['Chi Phí Lô Đang Chạy', 'Thực Chi Sổ Quỹ'],
            datasets: [{ data: [activeBatchCost, ledgerExp], backgroundColor: ['#10b981', '#f59e0b'], borderWidth: 0 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { size: 10, family: 'Inter' } } } } }
    });

    let cropP = 0, lsP = 0, aquaP = 0;
    (db.batches || []).filter(b => b.status !== 'harvested').forEach(b => {
        const p = Number(b.estimated_revenue || 0) - Number(b.total_cost || 0);
        if (b.domain === 'crop') cropP += p;
        else if (b.domain === 'livestock') lsP += p;
        else aquaP += p;
    });

    profitChartInst = new Chart(document.getElementById('profitChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Trồng Trọt', 'Vật Nuôi', 'Thủy Sản'],
            datasets: [{ label: 'Lợi Nhuận Kỳ Vọng (VNĐ)', data: [cropP, lsP, aquaP], backgroundColor: ['#10b981', '#f59e0b', '#06b6d4'], borderRadius: 6 }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { callback: v => (v / 1000000) + 'M' } } }, plugins: { legend: { display: false } } }
    });
}

function openFinancialDetailModal() {
    const tbody = document.getElementById('financialDetailTableBody'), tfoot = document.getElementById('financialDetailTableFooter');
    const activeBatches = db.batches.filter(b => b.status !== 'harvested').sort((a,b) => a.code.localeCompare(b.code, undefined, {numeric: true, sensitivity: 'base'}));
    if (activeBatches.length === 0) { tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center">Chưa có dữ liệu tính toán.</td></tr>'; tfoot.innerHTML = ''; } 
    else {
        let sumCost = 0, sumRev = 0;
        tbody.innerHTML = activeBatches.map(b => {
            const cat = db.categories.find(c => c.id === (b.category_id || b.categoryId)) || { name: 'N/A' };
            const loc = db.locations.find(l => l.id === (b.location_id || b.locationId)) || { name: 'N/A' };
            const cost = Number(b.total_cost || 0), rev = Number(b.estimated_revenue || 0), profit = rev - cost;
            sumCost += cost; sumRev += rev;
            return `<tr class="border-b border-slate-100 hover:bg-slate-50"><td class="p-3 font-bold">${b.code}</td><td class="p-3">${cat.name}</td><td class="p-3">${loc.name}</td><td class="p-3 text-right text-rose-600">${formatCurrency(cost)}</td><td class="p-3 text-right text-emerald-600">${formatCurrency(rev)}</td><td class="p-3 text-right font-bold ${profit>=0?'text-emerald-700':'text-rose-700'}">${formatCurrency(profit)}</td></tr>`;
        }).join('');
        tfoot.innerHTML = `<tr><td colspan="3" class="p-3 font-bold">TỔNG CỘNG:</td><td class="p-3 text-right text-rose-600 font-black">${formatCurrency(sumCost)}</td><td class="p-3 text-right text-emerald-600 font-black">${formatCurrency(sumRev)}</td><td class="p-3 text-right font-black">${formatCurrency(sumRev - sumCost)}</td></tr>`;
    }
    openModal('financialDetailModal');
}

// SẮP XẾP THÔNG MINH (THỜI GIAN MỚI NHẤT -> CŨ NHẤT)
function sortBatches(arr) { 
    return arr.sort((a, b) => {
        const dateA = new Date(a.start_date || 0);
        const dateB = new Date(b.start_date || 0);
        if (dateB > dateA) return 1;
        if (dateB < dateA) return -1;
        // Nếu cùng ngày bắt đầu, lô nào tạo sau (ID mới hơn) sẽ lên trước
        return b.id.localeCompare(a.id);
    }); 
}

function filterCropTab(type) { db.cropFilter = type; ['all','caylaunam','caynganngay'].forEach(t => { document.getElementById(`btn-crop-${t}`)&&(document.getElementById(`btn-crop-${t}`).className=t===type?"pb-2 border-b-2 border-emerald-600 text-emerald-600 font-bold":"pb-2 border-b-2 border-transparent text-slate-500 font-medium") }); renderCrops(); }
function filterLivestockTab(type) { db.livestockFilter = type; ['all','giasuc','giacam'].forEach(t => { document.getElementById(`btn-ls-${t}`)&&(document.getElementById(`btn-ls-${t}`).className=t===type?"pb-2 border-b-2 border-amber-600 text-amber-600 font-bold":"pb-2 border-b-2 border-transparent text-slate-500 font-medium") }); renderLivestock(); }
function filterAquacultureTab(type) { db.aquacultureFilter = type; ['all','canuocngot','dacsan'].forEach(t => { document.getElementById(`btn-aqua-${t}`)&&(document.getElementById(`btn-aqua-${t}`).className=t===type?"pb-2 border-b-2 border-cyan-600 text-cyan-600 font-bold":"pb-2 border-b-2 border-transparent text-slate-500 font-medium") }); renderAquaculture(); }
function filterHarvestTab(type) { db.harvestFilter = type; ['all','crop','livestock','aquaculture'].forEach(t => { document.getElementById(`btn-harvest-${t}`)&&(document.getElementById(`btn-harvest-${t}`).className=t===type?"pb-2 border-b-2 border-orange-600 text-orange-600 font-bold":"pb-2 border-b-2 border-transparent text-slate-500 font-medium") }); renderHarvests(); } 

function matchesBatchSearch(batch, keyword) {
    if (!keyword) return true;
    const cat = db.categories.find(c => c.id === (batch.category_id || batch.categoryId)) || {};
    const loc = db.locations.find(l => l.id === (batch.location_id || batch.locationId)) || {};
    const haystack = `${batch.code || ''} ${cat.name || ''} ${loc.name || ''} ${batch.stage_phase || ''} ${batch.notes || ''}`.toLowerCase();
    return haystack.includes(keyword);
}

function renderCrops() {
    const kw = (document.getElementById('cropSearchInput')?.value || '').trim().toLowerCase();
    const list = db.batches.filter(b => b.domain === 'crop' && b.status !== 'harvested'
        && (db.cropFilter === 'all' || (db.categories.find(c => c.id === b.category_id)?.subtype === db.cropFilter))
        && matchesBatchSearch(b, kw));
    document.getElementById('cropsGrid').innerHTML = sortBatches(list).map(createBatchCardHTML).join('') || '<p class="col-span-full text-center text-xs text-slate-400 py-8">Không tìm thấy lô trồng trọt nào.</p>';
}
function renderLivestock() {
    const kw = (document.getElementById('livestockSearchInput')?.value || '').trim().toLowerCase();
    const list = db.batches.filter(b => b.domain === 'livestock' && b.status !== 'harvested'
        && (db.livestockFilter === 'all' || (db.categories.find(c => c.id === b.category_id)?.subtype === db.livestockFilter))
        && matchesBatchSearch(b, kw));
    document.getElementById('livestockGrid').innerHTML = sortBatches(list).map(createBatchCardHTML).join('') || '<p class="col-span-full text-center text-xs text-slate-400 py-8">Không tìm thấy lứa vật nuôi nào.</p>';
}
function renderAquaculture() {
    const kw = (document.getElementById('aquacultureSearchInput')?.value || '').trim().toLowerCase();
    const list = db.batches.filter(b => b.domain === 'aquaculture' && b.status !== 'harvested'
        && (db.aquacultureFilter === 'all' || (db.categories.find(c => c.id === b.category_id)?.subtype === db.aquacultureFilter))
        && matchesBatchSearch(b, kw));
    document.getElementById('aquacultureGrid').innerHTML = sortBatches(list).map(createBatchCardHTML).join('') || '<p class="col-span-full text-center text-xs text-slate-400 py-8">Không tìm thấy ao nuôi thủy sản nào.</p>';
}

function createBatchCardHTML(batch) {
    const cat = db.categories.find(c => c.id === (batch.category_id || batch.categoryId)) || { name: 'N/A' };
    const loc = db.locations.find(l => l.id === (batch.location_id || batch.locationId)) || { name: 'N/A' };
    const finHtml = db.currentRole === 'owner' ? `
            <div class="financial-sensitive pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">Chi phí: <strong class="text-rose-600">${formatCurrency(batch.total_cost || 0)}</strong></span>
                <span class="text-slate-400">Dự thu: <strong class="text-emerald-600">${formatCurrency(batch.estimated_revenue || 0)}</strong></span>
            </div>` : '';
    return `
        <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 relative overflow-hidden transition hover:shadow-md hover:border-emerald-300">
            <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                    <span class="font-black text-emerald-800 text-sm block">${escapeHtmlText(batch.code)}</span>
                    <span class="text-[11px] font-bold text-slate-500">${escapeHtmlText(cat.name)}</span>
                </div>
                <div class="flex flex-col items-end space-y-1">
                    <span class="px-2 py-0.5 ${batch.health_status==='good'?'bg-emerald-100 text-emerald-800':batch.health_status==='warning'?'bg-amber-100 text-amber-800':'bg-rose-100 text-rose-800'} rounded font-bold text-[10px]">${batch.health_status==='good'?'Tốt':batch.health_status==='warning'?'Cảnh báo nhẹ':'Dịch bệnh'}</span>
                    <span class="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">${escapeHtmlText(batch.stage_phase)}</span>
                </div>
            </div>
            <div class="text-xs space-y-1.5 text-slate-600">
                <p><i class="fa-solid fa-location-dot text-slate-400 mr-1.5"></i>Vị trí: <strong>${escapeHtmlText(loc.name)}</strong></p>
                <p><i class="fa-solid fa-cubes text-slate-400 mr-1.5"></i>SL ban đầu: <strong>${formatNumber(batch.initial_quantity)}</strong></p>
                <p><i class="fa-solid fa-chart-line text-emerald-600 mr-1.5"></i>Sản lượng: <strong class="text-emerald-700">${escapeHtmlText(batch.yield_amount || 'Chưa có')}</strong></p>
            </div>
            ${finHtml}
            ${db.currentRole !== 'viewer' ? `
            <div class="pt-2 flex justify-between items-center border-t border-slate-100">
                <button onclick="openHarvestModal('${batch.id}')" class="px-2.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold rounded-lg text-[10px] transition"><i class="fa-solid fa-basket-shopping mr-1"></i>Thu Hoạch</button>
                <div class="flex space-x-1">
                    <button onclick="openEditBatchModal('${batch.id}')" class="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-[10px] transition"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteBatch('${batch.id}')" class="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-[10px] transition"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>` : ''}
        </div>
    `;
}

function renderHarvests() {
    const grid = document.getElementById('harvestGrid');
    if(!grid) return;
    let harvests = db.harvests || [];
    if(db.harvestFilter !== 'all') {
        harvests = harvests.filter(h => {
            const batch = db.batches.find(b => b.id === h.batch_id);
            return batch && batch.domain === db.harvestFilter;
        });
    }
    if(harvests.length === 0) {
        grid.innerHTML = '<p class="col-span-full text-center text-xs text-slate-400 py-8">Chưa có dữ liệu thu hoạch nào.</p>';
        return;
    }

    // Sắp xếp lịch sử thu hoạch theo ngày thu (từ mới đến cũ)
    const sortedHarvests = [...harvests].sort((a, b) => {
        const dateA = new Date(a.harvest_date || 0);
        const dateB = new Date(b.harvest_date || 0);
        if (dateB > dateA) return 1;
        if (dateB < dateA) return -1;
        return b.id.localeCompare(a.id);
    });

    grid.innerHTML = sortedHarvests.map(h => {
        const batch = db.batches.find(b => b.id === h.batch_id) || { code: 'N/A', domain: 'crop' };
        const cat = db.categories.find(c => c.id === (batch.category_id || batch.categoryId)) || { name: 'N/A' };
        const icon = batch.domain === 'crop' ? '<i class="fa-solid fa-wheat-awn text-emerald-600"></i>' : batch.domain === 'livestock' ? '<i class="fa-solid fa-cow text-amber-600"></i>' : '<i class="fa-solid fa-fish text-cyan-600"></i>';

        return `
        <div class="bg-gradient-to-br from-white to-orange-50/30 p-4 sm:p-5 rounded-2xl border border-orange-100 shadow-sm space-y-3 relative overflow-hidden transition hover:shadow-md hover:border-orange-300">
            <div class="flex items-center justify-between border-b border-orange-100 pb-2">
                <div>
                    <span class="font-black text-orange-800 text-sm flex items-center space-x-1.5">${icon} <span>Mã Đóng Gói: ${h.pack_code}</span></span>
                    <span class="text-[11px] font-bold text-slate-500">Giống: ${cat.name} (Lô gốc: ${batch.code})</span>
                </div>
                <div class="bg-orange-100 text-orange-700 w-8 h-8 rounded-xl flex items-center justify-center font-black"><i class="fa-solid fa-box"></i></div>
            </div>
            <div class="text-xs space-y-1.5 text-slate-600">
                <p><i class="fa-regular fa-calendar-check text-slate-400 w-4 text-center mr-1"></i>Ngày thu: <strong class="text-slate-800">${formatDateStandard(h.harvest_date)}</strong></p>
                <p><i class="fa-solid fa-scale-balanced text-slate-400 w-4 text-center mr-1"></i>Sản lượng: <strong class="text-orange-700">${formatNumber(h.quantity)} ${h.unit}</strong></p>
                ${db.currentRole === 'owner' ? `<p class="financial-sensitive"><i class="fa-solid fa-money-bill-wave text-slate-400 w-4 text-center mr-1"></i>Doanh thu: <strong class="text-emerald-600">${formatCurrency(h.revenue || 0)}</strong></p>` : ''}
                ${h.notes ? `<p class="italic text-[10px] bg-white/60 p-2 rounded border border-orange-50 mt-1">"${h.notes}"</p>` : ''}
            </div>
            <div class="pt-2 mt-2 border-t border-orange-100 flex justify-between items-center">
                <button onclick="openQRModal('${h.pack_code}')" class="flex-1 py-2 bg-white hover:bg-orange-50 border border-orange-200 text-orange-700 font-bold rounded-xl text-xs transition shadow-sm flex justify-center items-center space-x-1.5"><i class="fa-solid fa-qrcode"></i><span>QR Nguồn Gốc</span></button>
                ${db.currentRole === 'owner' ? `<button onclick="deleteHarvest('${h.id}')" class="ml-2 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs transition border border-rose-100"><i class="fa-solid fa-trash"></i></button>` : ''}
            </div>
        </div>
        `;
    }).join('');
}

function openHarvestModal(batchId) {
    const batch = db.batches.find(b => b.id === batchId);
    if (!batch) return;
    document.getElementById('harvestForm').reset();
    document.getElementById('harvestBatchIdInput').value = batch.id;
    document.getElementById('harvestBatchCodeDisplay').innerText = batch.code;
    document.getElementById('harvestDateInput').value = getVNDateString();
    const countThisBatch = (db.harvests || []).filter(h => h.batch_id === batch.id).length + 1;
    document.getElementById('harvestPackCodeInput').value = `${batch.code}-H${countThisBatch}`;
    openModal('harvestModal');
}

async function handleSaveHarvest(e) {
    e.preventDefault();
    const batchId = document.getElementById('harvestBatchIdInput').value;
    const batch = db.batches.find(b => b.id === batchId);
    if(!batch) return;

    const hType = document.querySelector('input[name="harvestType"]:checked').value; 
    const packCode = document.getElementById('harvestPackCodeInput').value;
    const hDate = document.getElementById('harvestDateInput').value;
    const hQty = Number(document.getElementById('harvestQuantityInput').value);
    const hUnit = document.getElementById('harvestUnitInput').value;
    const hRev = Number(document.getElementById('harvestRevenueInput').value || 0);
    const hNotes = document.getElementById('harvestNotesInput').value;

    if((db.harvests || []).some(h => h.pack_code === packCode)) {
        return showToast('Mã đóng gói này đã tồn tại!', 'error');
    }

    const newHarvest = {
        id: 'harv-' + Date.now(),
        batch_id: batch.id,
        pack_code: packCode,
        harvest_date: hDate,
        quantity: hQty,
        unit: hUnit,
        revenue: hRev,
        notes: hNotes,
        created_by: db.currentUser?.name || 'Admin'
    };
    db.harvests = db.harvests || [];
    db.harvests.push(newHarvest);

    const newLog = { 
        id: 'log-' + Date.now(), 
        batch_id: batch.id, 
        action_type: 'Thu Hoạch', 
        log_date: getVNDateTimeString(), 
        description: `Tiến hành thu hoạch ${hType==='full'?'TOÀN BỘ':'một phần'}. Sản lượng: ${hQty} ${hUnit}. Mã đóng gói: ${packCode}.\n${hNotes}`, 
        created_by: db.currentUser?.name || 'Admin', 
        image_urls: [] 
    };
    db.logs.push(newLog);

    if(hType === 'full') {
        batch.status = 'harvested';
    }

    saveLocalState();
    
    if (supabaseClient) {
        try {
            await supabaseClient.from('harvests').insert([newHarvest]);
            await supabaseClient.from('logs').insert([newLog]);
            if (hType === 'full') {
                await supabaseClient.from('batches').update({ status: batch.status }).eq('id', batch.id);
            }
        } catch (error) {
            console.error("Lỗi Supabase khi thu hoạch:", error);
            showToast('Đã lưu nội bộ nhưng lỗi đồng bộ Cloud!', 'error');
        }
    }

    closeModal('harvestModal');
    renderAllViews();
    showToast('Đã lưu thông tin thu hoạch thành công!');
}

async function deleteHarvest(id) {
    showConfirmModal('Xóa Dữ Liệu Thu Hoạch', 'Bạn có chắc chắn muốn xóa?', async () => {
        db.harvests = db.harvests.filter(h => h.id !== id);
        saveLocalState();
        renderAllViews();
        showToast('Đã xóa thành công!');

        if (supabaseClient) {
             const { error } = await supabaseClient.from('harvests').delete().eq('id', id);
             if (error) console.error("Lỗi Supabase Delete Harvest:", error);
        }
    });
}

function openQRModal(packCode) {
    const harvest = (db.harvests || []).find(x => x.pack_code === packCode); 
    if(!harvest) return;

    // Bắt buộc mở Modal TRƯỚC ĐỂ qrcode.js có thể tính toán chính xác kích thước container
    openModal('qrModal');
    
    document.getElementById('qrBatchCode').innerText = packCode;
    const qrcodeBox = document.getElementById('qrcodeBox');
    qrcodeBox.innerHTML = ''; // Xóa QR cũ nếu có
    
    // --- CẬP NHẬT TẠO ĐƯỜNG LINK TRUY XUẤT QR TỐI ƯU MỌI TÊN MIỀN ---
    let traceUrl = '';
    
    if (window.location.protocol === 'file:') {
        // CỐ ĐỊNH: Nếu chạy trực tiếp file trên máy tính, link QR phải trỏ về web thật 
        // (Vì điện thoại không thể quét link file:/// của máy tính bạn)
        // Dựa vào hình ảnh Github của bạn, repo là 'ongducfarm'
        const githubPagesUrl = 'https://alistar982k.github.io/ongducfarm'; 
        traceUrl = `${githubPagesUrl}/trace.html?batch=${harvest.batch_id}&pack=${encodeURIComponent(packCode)}`;
    } else {
        // TỰ ĐỘNG: Khi chạy trên Github Pages, Vercel, Host riêng...
        // Sử dụng Web API 'URL' để trình duyệt tự động nối đường dẫn chuẩn xác 100%
        // File 'trace.html' sẽ tự động được tìm thấy cùng cấp với file hiện tại.
        try {
            const urlObj = new URL('trace.html', window.location.href);
            urlObj.searchParams.set('batch', harvest.batch_id);
            urlObj.searchParams.set('pack', packCode);
            traceUrl = urlObj.href;
        } catch (e) {
            // Fallback an toàn phòng hờ lỗi trình duyệt cũ
            let basePath = window.location.href.split('?')[0];
            if (basePath.endsWith('.html')) basePath = basePath.substring(0, basePath.lastIndexOf('/'));
            if (basePath.endsWith('/')) basePath = basePath.slice(0, -1);
            traceUrl = `${basePath}/trace.html?batch=${harvest.batch_id}&pack=${encodeURIComponent(packCode)}`;
        }
    }
    // ---------------------------------------------
    
    // Dùng setTimeout để đảm bảo DOM của Modal đã hiển thị 100% rồi mới vẽ mã QR
    setTimeout(() => {
        qrcodeBox.innerHTML = '';
        new QRCode(qrcodeBox, { 
            text: traceUrl, 
            width: 200, 
            height: 200, 
            colorDark : "#022c22", 
            colorLight : "#ffffff",
            correctLevel : QRCode.CorrectLevel.H
        });
    }, 150);
}

function downloadQR() {
    const qrcodeBox = document.getElementById('qrcodeBox');
    const img = qrcodeBox.querySelector('img');
    const canvas = qrcodeBox.querySelector('canvas');
    let url = '';
    if (img && img.src && img.src.includes('data:image')) {
        url = img.src;
    } else if (canvas) {
        url = canvas.toDataURL('image/png');
    }
    
    if (url) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `QR_OngDucFarm_${document.getElementById('qrBatchCode').innerText}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    } else {
        showToast('Lỗi: Chưa tạo được mã QR', 'error');
    }
}

function openAddBatchModal(type) {
    document.getElementById('batchForm').reset();
    document.getElementById('batchTypeInput').value = type;
    document.getElementById('batchEditIdInput').value = '';
    document.getElementById('batchCategorySelect').innerHTML = db.categories.filter(c=>(c.type||c.domain)===type).map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
    document.getElementById('batchLocationSelect').innerHTML = db.locations.map(l=>`<option value="${l.id}">${l.name}</option>`).join('');
    document.getElementById('batchStartDateInput').value = getVNDateString();
    
    // Đổi text nút Submit theo loại domain
    const btnText = type === 'crop' ? 'Lưu Lô Trồng' : (type === 'livestock' ? 'Lưu vật nuôi' : 'Lưu con giống');
    document.getElementById('batchSubmitBtn').innerText = btnText;
    
    openModal('batchModal');
}

function openEditBatchModal(id) {
    const batch = db.batches.find(b => b.id === id); if(!batch) return;
    const cat = db.categories.find(c => c.id === batch.category_id);
    const type = cat ? (cat.type||cat.domain) : batch.domain;
    document.getElementById('batchTypeInput').value = type;
    document.getElementById('batchEditIdInput').value = batch.id;
    document.getElementById('batchCategorySelect').innerHTML = db.categories.filter(c=>(c.type||c.domain)===type).map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
    document.getElementById('batchLocationSelect').innerHTML = db.locations.map(l=>`<option value="${l.id}">${l.name}</option>`).join('');
    document.getElementById('batchCodeInput').value = batch.code;
    document.getElementById('batchCategorySelect').value = batch.category_id;
    document.getElementById('batchLocationSelect').value = batch.location_id;
    document.getElementById('batchStartDateInput').value = batch.start_date;
    document.getElementById('batchQuantityInput').value = batch.initial_quantity;
    document.getElementById('batchStageSelect').value = batch.stage_phase;
    document.getElementById('batchHealthSelect').value = batch.health_status;
    
    document.getElementById('batchTechParamsInput').value = batch.tech_params || '';
    document.getElementById('batchYieldAmountInput').value = batch.yield_amount || '';
    document.getElementById('batchNotesInput').value = batch.notes || '';

    document.getElementById('batchCostInput').value = batch.total_cost || 0;
    document.getElementById('batchRevenueInput').value = batch.estimated_revenue || 0;
    
    // Đổi text nút Submit theo loại domain
    const btnText = type === 'crop' ? 'Lưu Lô Trồng' : (type === 'livestock' ? 'Lưu vật nuôi' : 'Lưu con giống');
    document.getElementById('batchSubmitBtn').innerText = btnText;
    
    openModal('batchModal');
}

// HÀM LƯU LÔ HOÀN CHỈNH - ĐÃ KẾT NỐI SUPABASE CLOUD
async function handleSaveBatch(e) {
    e.preventDefault();
    if (db.currentRole === 'viewer') return showToast('Không có quyền chỉnh sửa!', 'error');
    const editId = document.getElementById('batchEditIdInput').value;
    const bData = {
        code: document.getElementById('batchCodeInput').value,
        category_id: document.getElementById('batchCategorySelect').value,
        location_id: document.getElementById('batchLocationSelect').value,
        start_date: document.getElementById('batchStartDateInput').value,
        initial_quantity: Number(document.getElementById('batchQuantityInput').value),
        stage_phase: document.getElementById('batchStageSelect').value,
        health_status: document.getElementById('batchHealthSelect').value,
        tech_params: document.getElementById('batchTechParamsInput').value,
        yield_amount: document.getElementById('batchYieldAmountInput').value,
        notes: document.getElementById('batchNotesInput').value,
        total_cost: Number(document.getElementById('batchCostInput').value||0),
        estimated_revenue: Number(document.getElementById('batchRevenueInput').value||0),
        domain: document.getElementById('batchTypeInput').value,
        status: 'active'
    };

    if(editId) {
        const idx = db.batches.findIndex(b => b.id === editId);
        if(idx !== -1) db.batches[idx] = { ...db.batches[idx], ...bData };
        
        saveLocalState();
        closeModal('batchModal');
        renderAllViews();
        showToast('Đã cập nhật thành công!');

        if (supabaseClient) {
            const { error } = await supabaseClient.from('batches').update(bData).eq('id', editId);
            if (error) console.error("Lỗi Supabase Update:", error);
        }
    } else {
        const newBatch = { id: 'b-' + Date.now(), ...bData };
        db.batches.push(newBatch);
        
        saveLocalState();
        closeModal('batchModal');
        renderAllViews();
        showToast('Đã thêm lô mới thành công!');

        if (supabaseClient) {
            const { error } = await supabaseClient.from('batches').insert([newBatch]);
            if (error) {
                console.error("Lỗi Supabase Insert:", error);
                showToast('Lưu local thành công nhưng lỗi đẩy lên Cloud!', 'error');
            }
        }
    }
}

async function deleteBatch(id) {
    if (db.currentRole === 'viewer') return showToast('Không có quyền xóa!', 'error');
    showConfirmModal('Xóa Lô/Lứa', 'Bạn có chắc chắn muốn xóa dữ liệu này?', async () => {
        db.batches = db.batches.filter(b => b.id !== id); 
        saveLocalState(); 
        renderAllViews(); 
        showToast('Đã xóa thành công!');

        if (supabaseClient) {
            const { error } = await supabaseClient.from('batches').delete().eq('id', id);
            if (error) console.error("Lỗi Supabase Delete:", error);
        }
    });
}

function openAddCategoryModal(type) {
    document.getElementById('catTypeInput').value = type;
    const subOpts = { crop: [{v:'caylaunam',l:'Cây Lâu Năm'},{v:'caynganngay',l:'Cây Ngắn Ngày'}], livestock: [{v:'giasuc',l:'Gia Súc'},{v:'giacam',l:'Gia Cầm'}], aquaculture: [{v:'canuocngot',l:'Cá Nước Ngọt'},{v:'dacsan',l:'Đặc Sản'}] };
    document.getElementById('catSubtypeSelect').innerHTML = (subOpts[type]||[]).map(o=>`<option value="${o.v}">${o.l}</option>`).join('');
    resetCategoryForm(); renderCategoryList(type); openModal('categoryModal');
}
function resetCategoryForm() { document.getElementById('catEditIdInput').value=''; document.getElementById('catNameInput').value=''; document.getElementById('btnSaveCat').innerText='Thêm Giống'; }
function renderCategoryList(type) {
    document.getElementById('categoryListContainer').innerHTML = db.categories.filter(c=>(c.type||c.domain)===type).map(c=>`
        <div class="bg-slate-50 p-2 rounded border border-slate-200 flex justify-between items-center">
            <span class="font-bold">${c.name}</span>
            <div>
                <button type="button" onclick="editCategory('${c.id}')" class="text-indigo-600 px-2 font-bold"><i class="fa-solid fa-pen"></i></button>
                <button type="button" onclick="deleteCategory('${c.id}')" class="text-rose-600 px-2 font-bold"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>
    `).join('');
}
function editCategory(id) {
    const cat = db.categories.find(c=>c.id===id); if(!cat) return;
    document.getElementById('catEditIdInput').value = cat.id; document.getElementById('catNameInput').value = cat.name; document.getElementById('catSubtypeSelect').value = cat.subtype; document.getElementById('btnSaveCat').innerText = 'Lưu Cập Nhật';
}
async function handleSaveCategory(e) {
    e.preventDefault();
    const id = document.getElementById('catEditIdInput').value, type = document.getElementById('catTypeInput').value, name = document.getElementById('catNameInput').value, subtype = document.getElementById('catSubtypeSelect').value;
    
    if(id) { 
        const idx = db.categories.findIndex(c=>c.id===id); 
        if(idx!==-1) { 
            db.categories[idx].name=name; 
            db.categories[idx].subtype=subtype; 
            if (supabaseClient) {
                 const { error } = await supabaseClient.from('categories').update({ name, subtype }).eq('id', id);
                 if(error) console.error("Lỗi Supabase Update Category:", error);
            }
        } 
    } else { 
        const newCat = {id:'cat-'+Date.now(), name, type, subtype, domain:type, group:subtype};
        db.categories.push(newCat); 
        if (supabaseClient) {
             const { error } = await supabaseClient.from('categories').insert([newCat]);
             if(error) console.error("Lỗi Supabase Insert Category:", error);
        }
    }
    saveLocalState(); resetCategoryForm(); renderCategoryList(type); renderAllViews(); showToast('Lưu danh mục thành công!');
}
function deleteCategory(id) { 
    showConfirmModal('Xóa Danh Mục', 'Xác nhận xóa giống này?', async ()=>{ 
        db.categories=db.categories.filter(c=>c.id!==id); 
        saveLocalState(); 
        renderCategoryList(document.getElementById('catTypeInput').value); 
        renderAllViews(); 
        showToast('Đã xóa!'); 
        if (supabaseClient) {
             const { error } = await supabaseClient.from('categories').delete().eq('id', id);
             if(error) console.error("Lỗi Supabase Delete Category:", error);
        }
    }); 
}

function renderLogs() {
    const grid = document.getElementById('logsGrid');
    if(!grid) return;
    const kw = (document.getElementById('logSearchInput')?.value || '').trim().toLowerCase();
    
    // LỌC CHAT AI, LỌC TÌM KIẾM VÀ SẮP XẾP TỪ MỚI ĐẾN CŨ
    const displayLogs = (db.logs || [])
        .filter(l => {
            if (l.action_type === 'AI_CHAT_HISTORY') return false;
            if (!kw) return true;
            const b = db.batches.find(x => x.id === l.batch_id) || {};
            const loc = db.locations.find(x => x.id === b.location_id) || {};
            const hay = `${l.action_type || ''} ${l.description || ''} ${l.created_by || ''} ${b.code || ''} ${loc.name || ''}`.toLowerCase();
            return hay.includes(kw);
        })
        .sort((a, b) => new Date(b.log_date) - new Date(a.log_date));
    
    if(displayLogs.length===0) { grid.innerHTML='<p class="col-span-full text-center text-xs text-slate-400 py-8">Không có nhật ký thực địa nào.</p>'; return; }
    
    // Xóa hàm .slice().reverse() cũ vì đã sort chính xác ở trên
    grid.innerHTML = displayLogs.map(l => {
        const b = db.batches.find(x=>x.id===l.batch_id) || {code:'N/A'};
        const loc = db.locations.find(x=>x.id===b.location_id) || {name:'Chưa rõ vị trí'};
        let imgHTML = '';
        if(l.image_urls && l.image_urls.length > 0) {
            const imgUrl = Array.isArray(l.image_urls) ? l.image_urls[0] : (typeof l.image_urls==='string' && l.image_urls.startsWith('[')) ? JSON.parse(l.image_urls)[0] : l.image_urls;
            
            // Xử lý tạo nội dung cho chú thích ảnh: Làm gì - Ở đâu - Vật tư gì
            let materialUsed = 'Không dùng';
            if (l.description && l.description.includes('Đã xuất kho:')) {
                const parts = l.description.split('Đã xuất kho:');
                if (parts.length > 1) {
                    materialUsed = parts[1].split('.')[0].trim();
                }
            }
            const captionText = `<i class="fa-solid fa-circle-check text-purple-500 mr-1"></i>Hoạt động: <strong>${l.action_type}</strong><br><i class="fa-solid fa-location-dot text-slate-400 mr-1 mt-1"></i>Vị trí: <strong>${loc.name} (Lô ${b.code})</strong><br><i class="fa-solid fa-box text-teal-500 mr-1 mt-1"></i>Vật tư: <strong>${materialUsed}</strong>`;
            
            imgHTML = `
                <div class="mt-2.5">
                    <div class="cursor-pointer overflow-hidden rounded-xl border border-slate-200" onclick="openImageLightbox('${imgUrl}', '')">
                        <img src="${imgUrl}" loading="lazy" decoding="async" class="w-full h-36 object-cover hover:scale-105 transition" onerror="this.src='https://placehold.co/600x400/0f172a/ffffff?text=Anh+Loi';">
                    </div>
                    <div class="bg-slate-50 border border-slate-100 p-2.5 rounded-xl mt-1.5 text-[10px] text-slate-600 leading-relaxed shadow-sm">
                        ${captionText}
                    </div>
                </div>`;
        }
        const expiryBadge = '';
        return `
            <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2 text-xs">
                <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <span class="font-bold text-purple-900">${l.action_type}</span>
                    <div class="flex items-center space-x-1.5">
                        ${expiryBadge}
                        <span class="text-[10px] text-slate-400">${formatDateStandard(l.log_date)}</span>
                    </div>
                </div>
                <p class="text-slate-700 font-medium whitespace-pre-wrap">${l.description}</p>${imgHTML}
                <div class="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-100 mt-2">
                    <span>Bởi: <strong>${l.created_by}</strong></span>
                    <div class="flex items-center space-x-2"><span>Lô: <strong>${b.code}</strong></span>${db.currentRole!=='viewer'?`<button onclick="deleteLog('${l.id}')" class="text-rose-600 font-bold px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100"><i class="fa-solid fa-trash"></i></button>`:''}</div>
                </div>
            </div>`;
    }).join('');
}
let pendingWatermarkedLogImage = null;

function clearLogImagePreview() {
    pendingWatermarkedLogImage = null;
    const inp = document.getElementById('logImageInput');
    if (inp) inp.value = '';
    document.getElementById('logImagePreviewBox')?.classList.add('hidden');
}

async function previewLogWatermarkedImage() {
    const fileInput = document.getElementById('logImageInput');
    const previewBox = document.getElementById('logImagePreviewBox');
    const previewImg = document.getElementById('logImagePreviewImg');
    const previewStatus = document.getElementById('logImagePreviewStatus');
    if (!fileInput || !fileInput.files[0]) {
        clearLogImagePreview();
        return;
    }

    pendingWatermarkedLogImage = null;
    if (previewBox) previewBox.classList.remove('hidden');
    if (previewStatus) previewStatus.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i>Đang đóng dấu ngày giờ & GPS...';

    try {
        const bId = document.getElementById('logBatchSelect')?.value;
        const batchObj = db.batches.find(b => b.id === bId);
        const locObj = db.locations.find(l => l.id === batchObj?.location_id);
        const catObj = db.categories.find(c => c.id === batchObj?.category_id);
        const locParts = [
            locObj?.name || 'Ông Đức Farm',
            batchObj?.code ? `Lô ${batchObj.code}` : '',
            catObj?.name || ''
        ].filter(Boolean);
        const gpsText = await getCurrentGPSCoords(2500);

        const stamped = await compressAndWatermarkImage(fileInput.files[0], {
            logDate: document.getElementById('logDateInput')?.value,
            locationLine: locParts.join(' • '),
            actionType: document.getElementById('logActionSelect')?.value,
            staffName: db.currentUser?.name || 'Admin',
            gpsText: gpsText
        });

        pendingWatermarkedLogImage = stamped;
        if (previewImg) previewImg.src = stamped;
        if (previewStatus) previewStatus.innerHTML = '<i class="fa-solid fa-circle-check mr-1"></i>Ảnh đã đóng dấu sẵn sàng tải lên Drive:';
    } catch (err) {
        console.error('Lỗi xem trước ảnh:', err);
        if (previewStatus) previewStatus.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-rose-500 mr-1"></i>Không thể đóng dấu ảnh này.';
    }
}

function openAddLogModal() {
    if (db.currentRole === 'viewer') return showToast('Không có quyền!', 'error');
    const activeBatches = (db.batches || []).filter(b => b.status !== 'harvested');
    const batchOptions = activeBatches.length > 0
        ? activeBatches.map(b => `<option value="${b.id}">${escapeHtmlText(b.code)}</option>`).join('')
        : (db.batches || []).map(b => `<option value="${b.id}">${escapeHtmlText(b.code)} (Đã thu hoạch)</option>`).join('');
    document.getElementById('logBatchSelect').innerHTML = batchOptions;
    document.getElementById('logDateInput').value = getVNDateTimeString();
    document.getElementById('logUseInventoryCheckbox').checked = false;
    document.getElementById('logDescInput').value = '';
    clearLogImagePreview();
    toggleLogInventoryParams();
    openModal('logModal');
}
function toggleLogInventoryParams() {
    const chk = document.getElementById('logUseInventoryCheckbox').checked, p = document.getElementById('logInventoryParams');
    if(chk) { p.classList.remove('hidden'); document.getElementById('logInventorySelect').innerHTML = db.inventory.map(i => `<option value="${i.id}">${i.name} (Kho: ${i.quantity} ${i.unit||''})</option>`).join(''); } else { p.classList.add('hidden'); }
}

// Lấy tọa độ GPS nhanh (tối đa 2.5 giây, nếu từ chối hoặc mất sóng vẫn lưu ảnh bình thường)
function getCurrentGPSCoords(timeoutMs = 2500) {
    return new Promise(resolve => {
        if (!navigator.geolocation) return resolve('');
        let done = false;
        const finish = (val) => { if (!done) { done = true; resolve(val); } };
        const timer = setTimeout(() => finish(''), timeoutMs);

        navigator.geolocation.getCurrentPosition(
            pos => {
                clearTimeout(timer);
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                const latDir = lat >= 0 ? 'N' : 'S';
                const lonDir = lon >= 0 ? 'E' : 'W';
                finish(`${Math.abs(lat).toFixed(5)}°${latDir}, ${Math.abs(lon).toFixed(5)}°${lonDir}`);
            },
            () => { clearTimeout(timer); finish(''); },
            { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
        );
    });
}

// Tải logo an toàn CORS để không làm lỗi xuất ảnh Canvas
function loadCorsSafeLogo(url) {
    return new Promise(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => resolve(null), 2000);
        img.onload = () => {
            clearTimeout(timer);
            try {
                const testCvs = document.createElement('canvas');
                testCvs.width = 4; testCvs.height = 4;
                testCvs.getContext('2d').drawImage(img, 0, 0, 4, 4);
                testCvs.toDataURL();
                resolve(img);
            } catch (e) {
                resolve(null);
            }
        };
        img.onerror = () => { clearTimeout(timer); resolve(null); };
        img.src = url;
    });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function truncateCanvasText(ctx, text, maxWidth) {
    if (!text) return '';
    if (ctx.measureText(text).width <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 0 && ctx.measureText(trimmed + '...').width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
    }
    return trimmed + '...';
}

function drawMapPinIcon(ctx, cx, cy, size) {
    ctx.save();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.18, size * 0.36, Math.PI, 0, false);
    ctx.lineTo(cx, cy + size * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#022c22';
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.18, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function parseStampTimeParts(logDateStr) {
    const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    let d = getVNTime();
    if (logDateStr && logDateStr.includes('T')) {
        const [datePart, timePart] = logDateStr.split('T');
        const [y, m, day] = datePart.split('-').map(Number);
        const [hh, mm] = timePart.split(':').map(Number);
        if (!isNaN(y) && !isNaN(m) && !isNaN(day)) {
            d = new Date(y, m - 1, day, hh || 0, mm || 0);
        }
    }
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return {
        timeStr: `${hh}:${mm}`,
        weekdayStr: weekdays[d.getDay()],
        dateStr: `${dd}/${mo}/${yyyy}`
    };
}

// NÉN ẢNH & IN ĐÓNG DẤU NGÀY GIỜ + VỊ TRÍ CHUẨN APP THỰC ĐỊA
async function compressAndWatermarkImage(file, meta = {}) {
    const logoUrl = 'https://ujqkqopzztpmmahhncfv.supabase.co/storage/v1/object/public/Public/logo.png';
    const logoImg = await loadCorsSafeLogo(logoUrl);

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = event => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width, height = img.height;
                const max_size = 1280;
                if (width > height && width > max_size) {
                    height = Math.round(height * (max_size / width));
                    width = max_size;
                } else if (height > max_size) {
                    width = Math.round(width * (max_size / height));
                    height = max_size;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Tỷ lệ co giãn thông minh theo chiều rộng ảnh (chuẩn cả ảnh dọc & ảnh ngang)
                const scale = Math.max(0.72, Math.min(1.15, width / 960));
                const pad = Math.round(28 * scale);
                const fontStack = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

                const timeFont = Math.round(56 * scale);
                const dayFont = Math.round(18 * scale);
                const dateFont = Math.round(22 * scale);
                const locFont = Math.round(23 * scale);
                const subFont = Math.round(17 * scale);

                const { timeStr, weekdayStr, dateStr } = parseStampTimeParts(meta.logDate);
                const locationText = meta.locationLine || 'Ông Đức Farm';
                const subParts = [meta.actionType, meta.staffName ? `NV: ${meta.staffName}` : '', meta.gpsText].filter(Boolean);
                const subText = subParts.join('  •  ');

                // 1. VẼ LỚP NỀN MỜ GRADIENT CẠNH DƯỚI (ĐẢM BẢO CHỮ LUÔN RÕ NÉT)
                const blockH = Math.round(timeFont + locFont * 1.45 + (subText ? subFont * 1.45 : 0) + 12 * scale);
                const scrimH = Math.min(height * 0.45, blockH + pad * 3.2);
                const grad = ctx.createLinearGradient(0, height - scrimH, 0, height);
                grad.addColorStop(0, 'rgba(2, 6, 23, 0)');
                grad.addColorStop(0.38, 'rgba(2, 6, 23, 0.52)');
                grad.addColorStop(1, 'rgba(2, 6, 23, 0.90)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, height - scrimH, width, scrimH);

                // 2. VẼ TEM THƯƠNG HIỆU KÍNH MỜ Ở GÓC TRÊN BÊN PHẢI
                const badgeTitleFont = Math.round(16 * scale);
                const badgeSubFont = Math.round(11 * scale);
                const logoSize = Math.round(32 * scale);
                const badgePadX = Math.round(12 * scale);
                const badgePadY = Math.round(8 * scale);

                ctx.font = `800 ${badgeTitleFont}px ${fontStack}`;
                const brandTitleW = ctx.measureText('ÔNG ĐỨC FARM').width;
                ctx.font = `700 ${badgeSubFont}px ${fontStack}`;
                const brandSubW = ctx.measureText('✓ XÁC THỰC THỰC ĐỊA').width;

                const badgeTextW = Math.max(brandTitleW, brandSubW);
                const pillW = badgePadX * 2 + logoSize + Math.round(10 * scale) + badgeTextW;
                const pillH = logoSize + badgePadY * 2;
                const pillX = width - pad - pillW;
                const pillY = pad;

                ctx.save();
                drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
                ctx.fillStyle = 'rgba(2, 44, 34, 0.76)';
                ctx.fill();
                ctx.lineWidth = Math.max(1, 1.5 * scale);
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
                ctx.stroke();

                // Vẽ logo tròn bên trong tem
                const logoCx = pillX + badgePadX + logoSize / 2;
                const logoCy = pillY + pillH / 2;
                ctx.beginPath();
                ctx.arc(logoCx, logoCy, logoSize / 2, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                if (logoImg) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(logoCx, logoCy, logoSize / 2 - 1, 0, Math.PI * 2);
                    ctx.clip();
                    ctx.drawImage(logoImg, logoCx - logoSize / 2, logoCy - logoSize / 2, logoSize, logoSize);
                    ctx.restore();
                } else {
                    ctx.fillStyle = '#059669';
                    ctx.font = `900 ${Math.round(14 * scale)}px ${fontStack}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('✓', logoCx, logoCy + 1);
                }

                // Chữ trong tem thương hiệu
                const badgeTextX = pillX + badgePadX + logoSize + Math.round(9 * scale);
                ctx.textAlign = 'left';
                ctx.textBaseline = 'top';
                ctx.fillStyle = '#ffffff';
                ctx.font = `800 ${badgeTitleFont}px ${fontStack}`;
                ctx.fillText('ÔNG ĐỨC FARM', badgeTextX, pillY + badgePadY + Math.round(1 * scale));

                ctx.fillStyle = '#34d399';
                ctx.font = `700 ${badgeSubFont}px ${fontStack}`;
                ctx.fillText('✓ XÁC THỰC THỰC ĐỊA', badgeTextX, pillY + badgePadY + badgeTitleFont + Math.round(3 * scale));
                ctx.restore();

                // 3. VẼ KHỐI NGÀY GIỜ & VỊ TRÍ (TIMEMARK STYLE) Ở GÓC DƯỚI TRÁI
                const barW = Math.max(4, Math.round(6 * scale));
                const barX = pad;
                const barY = height - pad - blockH;
                const textX = barX + barW + Math.round(16 * scale);
                const maxTextW = width - textX - pad;

                // Thanh dọc màu xanh ngọc nổi bật
                const barGrad = ctx.createLinearGradient(barX, barY, barX, barY + blockH);
                barGrad.addColorStop(0, '#34d399');
                barGrad.addColorStop(1, '#059669');
                drawRoundedRect(ctx, barX, barY, barW, blockH, barW / 2);
                ctx.fillStyle = barGrad;
                ctx.fill();

                // Bóng đổ chữ nhẹ giúp đọc rõ mọi góc sáng/tối
                ctx.save();
                ctx.textAlign = 'left';
                ctx.textBaseline = 'top';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
                ctx.shadowBlur = Math.round(6 * scale);
                ctx.shadowOffsetY = Math.round(2 * scale);

                // Dòng 1: Đồng hồ lớn + Thứ & Ngày
                const y1 = barY - Math.round(4 * scale);
                ctx.fillStyle = '#ffffff';
                ctx.font = `800 ${timeFont}px ${fontStack}`;
                ctx.fillText(timeStr, textX, y1);
                const timeW = ctx.measureText(timeStr).width;

                // Vạch ngăn cách mảnh
                const divX = textX + timeW + Math.round(14 * scale);
                const divH = Math.round(timeFont * 0.72);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
                ctx.fillRect(divX, barY + Math.round(7 * scale), Math.max(1.5, 2 * scale), divH);

                const dateX = divX + Math.round(14 * scale);
                ctx.fillStyle = '#6ee7b7';
                ctx.font = `700 ${dayFont}px ${fontStack}`;
                ctx.fillText(weekdayStr.toUpperCase(), dateX, barY + Math.round(4 * scale));

                ctx.fillStyle = '#f8fafc';
                ctx.font = `700 ${dateFont}px ${fontStack}`;
                ctx.fillText(dateStr, dateX, barY + dayFont + Math.round(9 * scale));

                // Dòng 2: Icon định vị + Tên Thửa đất / Khu vực / Lô
                const y2 = barY + timeFont + Math.round(10 * scale);
                const pinSize = Math.round(20 * scale);
                drawMapPinIcon(ctx, textX + pinSize * 0.4, y2 + locFont * 0.5, pinSize);

                const locTextX = textX + Math.round(pinSize * 1.15);
                ctx.fillStyle = '#ffffff';
                ctx.font = `700 ${locFont}px ${fontStack}`;
                ctx.fillText(truncateCanvasText(ctx, locationText, maxTextW - (locTextX - textX)), locTextX, y2);

                // Dòng 3: Hoạt động + Nhân viên + Tọa độ GPS
                if (subText) {
                    const y3 = y2 + Math.round(locFont * 1.42);
                    ctx.fillStyle = '#cbd5e1';
                    ctx.font = `500 ${subFont}px ${fontStack}`;
                    ctx.fillText(truncateCanvasText(ctx, subText, maxTextW), textX, y3);
                }
                ctx.restore();

                resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            img.onerror = error => reject(error);
        };
        reader.onerror = error => reject(error);
    });
}

async function handleSaveLog(e) {
    e.preventDefault();
    if (db.currentRole === 'viewer') return showToast('Không có quyền ghi nhật ký!', 'error');
    const submitBtn = document.getElementById('logSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.innerText = "Đang xử lý...";

    const bId = document.getElementById('logBatchSelect').value; let desc = document.getElementById('logDescInput').value;
    let isBatchCostUpdated = false;
    let newTotalCost = 0;

    if(document.getElementById('logUseInventoryCheckbox').checked) {
        const invId = document.getElementById('logInventorySelect').value, qty = Number(document.getElementById('logInventoryQtyInput').value);
        const invItem = db.inventory.find(i => i.id === invId);
        if(invItem && qty > 0) {
            if(qty > invItem.quantity) {
                submitBtn.disabled = false; submitBtn.innerText = "Lưu Nhật Ký";
                return showToast('Xuất kho vượt mức tồn!', 'error');
            }
            invItem.quantity -= qty;
            const cAdd = qty * Number(invItem.unit_price || 0);
            const batch = db.batches.find(b => b.id === bId); 
            if(batch) {
                batch.total_cost = Number(batch.total_cost||0) + cAdd;
                newTotalCost = batch.total_cost;
                isBatchCostUpdated = true;
            }
            desc += `\n[Tự động] Đã xuất kho: ${qty} ${invItem.unit||''} ${invItem.name}. (+ ${formatCurrency(cAdd)})`;
            
            if(supabaseClient) {
                await supabaseClient.from('inventory').update({ quantity: invItem.quantity }).eq('id', invId);
            }
        }
    }
    
    const fileInput = document.getElementById('logImageInput'); let imgUrls = [];
    if(fileInput && fileInput.files[0]) { 
        try{ 
            showToast('Đang đóng dấu ngày giờ, vị trí & tải ảnh lên Drive...', 'info');

            let compressedBase64 = pendingWatermarkedLogImage;
            if (!compressedBase64) {
                const batchObj = db.batches.find(b => b.id === bId);
                const locObj = db.locations.find(l => l.id === batchObj?.location_id);
                const catObj = db.categories.find(c => c.id === batchObj?.category_id);
                const locParts = [
                    locObj?.name || 'Ông Đức Farm',
                    batchObj?.code ? `Lô ${batchObj.code}` : '',
                    catObj?.name || ''
                ].filter(Boolean);
                const gpsText = await getCurrentGPSCoords(2500);

                compressedBase64 = await compressAndWatermarkImage(fileInput.files[0], {
                    logDate: document.getElementById('logDateInput').value,
                    locationLine: locParts.join(' • '),
                    actionType: document.getElementById('logActionSelect').value,
                    staffName: db.currentUser?.name || 'Admin',
                    gpsText: gpsText
                });
            }
            pendingWatermarkedLogImage = null;
            const base64Data = compressedBase64.split(',')[1];
            const mimeType = "image/jpeg";
            
            const payloadJSON = JSON.stringify({
                file: base64Data,
                data: base64Data,
                base64: base64Data,
                filename: `FarmLog_${Date.now()}_${fileInput.files[0].name.replace(/[^a-zA-Z0-9.]/g, '')}.jpg`,
                mimeType: mimeType
            });
            
            // Gửi request tới Google Drive Apps Script
            const response = await fetch(googleDriveScriptUrl, { 
                method: "POST",
                headers: {
                    "Content-Type": "text/plain;charset=utf-8" // Tránh bị lỗi chặn CORS preflight OPTIONS
                },
                body: payloadJSON 
            });
            
            const textResult = await response.text();
            let driveLink = null;
            
            if (textResult.trim().startsWith("http")) {
                driveLink = textResult.trim();
            } else {
                try {
                    const result = JSON.parse(textResult);
                    driveLink = result.link || result.url || result.fileUrl || result.webViewLink || (result.data && result.data.link) || result.id;
                    if (!driveLink && result.status === 'success') driveLink = result.url;
                } catch (err) {
                    console.warn("Google Drive không trả về JSON hợp lệ:", textResult.substring(0, 150));
                }
            }
            
            if (driveLink) {
                imgUrls.push(driveLink);
            } else {
                let shortErr = textResult.substring(0, 40);
                throw new Error(shortErr ? "Drive trả về: " + shortErr : "Phản hồi rỗng");
            }
        } catch(e) {
            console.error("Lỗi upload ảnh:", e);
            submitBtn.disabled = false;
            submitBtn.innerText = "Lưu Nhật Ký";
            return showToast('Lỗi Upload: ' + e.message, 'error'); 
        } 
    }

    const newLog = { id: 'log-' + Date.now(), batch_id: bId, action_type: document.getElementById('logActionSelect').value, log_date: document.getElementById('logDateInput').value, description: desc, created_by: db.currentUser?.name || 'Admin', image_urls: imgUrls };
    db.logs.push(newLog);
    
    try {
        saveLocalState(); 
    } catch(e) {
        if (e.name === 'QuotaExceededError') {
            showToast('Bộ nhớ thiết bị đã đầy! Đang dọn dẹp...', 'error');
            db.logs = db.logs.slice(-20);
            saveLocalState();
        }
    }

    if (supabaseClient) {
        try {
             await supabaseClient.from('logs').insert([newLog]);
             if (isBatchCostUpdated) {
                  await supabaseClient.from('batches').update({ total_cost: newTotalCost }).eq('id', bId);
             }
        } catch(error) {
            console.error("Lỗi Supabase khi lưu Log:", error);
            showToast('Đã lưu nội bộ nhưng lỗi đồng bộ Cloud!', 'error');
        }
    }

    submitBtn.disabled = false;
    submitBtn.innerText = "Lưu Nhật Ký";
    closeModal('logModal'); renderLogs(); renderDashboard(); renderInventory(); renderCrops(); renderLivestock(); renderAquaculture(); showToast('Đã lưu nhật ký!');
}

function deleteLog(id) {
    if (db.currentRole === 'viewer') return showToast('Không có quyền xóa nhật ký!', 'error');
    showConfirmModal('Xóa Nhật Ký', 'Bạn chắc chắn muốn xóa bản ghi này?', async () => {
        db.logs = db.logs.filter(x => x.id !== id);
        saveLocalState();
        renderLogs();
        renderDashboard();
        showToast('Đã xóa nhật ký!');
        if (supabaseClient) {
            const { error } = await supabaseClient.from('logs').delete().eq('id', id);
            if (error) console.error('Lỗi Supabase Delete Log:', error);
        }
    });
}

// ==========================================
// TỰ ĐỘNG XÓA NHẬT KÝ THỰC ĐỊA TỪ NGÀY THỨ 30
// ==========================================
const LOG_RETENTION_DAYS = 30; // Số ngày giữ nhật ký (xóa từ ngày thứ 30 trở đi)

// Quy đổi chuỗi ngày nhật ký về mốc thời gian chuẩn Việt Nam (UTC+7)
function parseLogDateToVNMs(dStr) {
    if (!dStr) return null;
    // Dạng YYYY-MM-DDTHH:mm (không có múi giờ) hoặc YYYY-MM-DD
    const localMatch = String(dStr).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (localMatch) {
        const [, y, m, d, hh = '0', mm = '0', ss = '0'] = localMatch;
        return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)).getTime();
    }
    // Dạng ISO chuẩn có Z hoặc múi giờ
    const parsed = new Date(dStr);
    if (isNaN(parsed.getTime())) return null;
    return parsed.getTime() + (parsed.getTimezoneOffset() * 60000) + (3600000 * 7);
}

// Tính số ngày tuổi của một bản ghi nhật ký
function getLogAgeDays(logDateStr) {
    const logMs = parseLogDateToVNMs(logDateStr);
    if (logMs === null) return 0;
    return Math.floor((getVNTime().getTime() - logMs) / 86400000);
}

async function autoCleanupOldLogs(showIfNone = false) {
    // Chỉ Chủ trang trại mới thực thi lệnh xóa Cloud để đảm bảo quyền & tránh xóa chồng chéo
    if (db.currentRole !== 'owner') {
        if (showIfNone) showToast('Chỉ Chủ trang trại mới có quyền dọn nhật ký cũ!', 'error');
        return;
    }

    try {
        let logsToCheck = db.logs || [];

        // Lấy toàn bộ id + log_date trên Cloud để quét sạch kể cả khi vượt quá giới hạn 200 dòng hiển thị
        if (supabaseClient) {
            const { data, error } = await supabaseClient
                .from('logs')
                .select('id, log_date, action_type');
            if (!error && Array.isArray(data)) {
                logsToCheck = data;
            }
        }

        // Lọc các bản ghi Nhật Ký Thực Địa có tuổi >= 30 ngày
        const expiredIds = logsToCheck
            .filter(l => {
                if (!l || l.action_type === 'AI_CHAT_HISTORY') return false;
                // Nếu muốn GIỮ LẠI nhật ký "Thu Hoạch" cho mã QR, bỏ dấu // ở dòng dưới:
                // if (l.action_type === 'Thu Hoạch' || l.action_type === 'Thu hoạch') return false;
                return getLogAgeDays(l.log_date) >= LOG_RETENTION_DAYS;
            })
            .map(l => l.id);

        if (expiredIds.length === 0) {
            if (showIfNone) showToast(`Không có nhật ký nào quá ${LOG_RETENTION_DAYS} ngày!`, 'info');
            return;
        }

        // Xóa trên Supabase theo từng đợt 50 bản ghi để tránh quá tải URL
        if (supabaseClient) {
            for (let i = 0; i < expiredIds.length; i += 50) {
                const chunk = expiredIds.slice(i, i + 50);
                const { error } = await supabaseClient.from('logs').delete().in('id', chunk);
                if (error) {
                    console.error('Lỗi tự động xóa logs trên Supabase:', error);
                    if (showIfNone) showToast('Lỗi xóa Cloud: ' + error.message, 'error');
                    return;
                }
            }
        }

        // Cập nhật lại bộ nhớ local & giao diện
        const expiredSet = new Set(expiredIds);
        db.logs = (db.logs || []).filter(l => !expiredSet.has(l.id));
        saveLocalState();
        renderLogs();
        renderDashboard();

        showToast(`Đã tự động xóa ${expiredIds.length} nhật ký thực địa quá ${LOG_RETENTION_DAYS} ngày!`, 'info');
    } catch (err) {
        console.error('Lỗi autoCleanupOldLogs:', err);
    }
}

function setCameraGrid(cols) {
    db.cameraGridCols = cols; const c = document.getElementById('cameraGridContainer');
    c.className = cols===1?"grid grid-cols-1 gap-4":cols===3?"grid grid-cols-1 md:grid-cols-3 gap-4":"grid grid-cols-1 md:grid-cols-2 gap-4";
    [1,2,3].forEach(x => { document.getElementById(`btn-cam-grid-${x}`)&&(document.getElementById(`btn-cam-grid-${x}`).className=x===cols?"px-2.5 py-1 rounded-lg bg-white text-slate-900 font-bold shadow-sm transition":"px-2.5 py-1 rounded-lg text-slate-600 font-bold hover:bg-white transition") });
}
function renderCameras() {
    const container = document.getElementById('cameraGridContainer'); if(!container) return;
    if(db.cameras.length===0) { container.innerHTML='<div class="col-span-full p-8 bg-white rounded-xl text-center text-slate-500 text-xs">Chưa có camera.</div>'; return; }
    const bg = ['linear-gradient(135deg,#064e3b 0%,#022c22 100%)', 'linear-gradient(135deg,#083344 0%,#051923 100%)'];
    container.innerHTML = db.cameras.map((c,idx) => {
        const loc = db.locations.find(l=>l.id===c.location_id)||{name:'Chưa gán'};
        return `
        <div class="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-lg flex flex-col relative">
            <div class="bg-slate-950/80 px-4 py-2 flex justify-between z-10 text-xs"><div class="flex items-center space-x-2"><span class="w-2 h-2 rounded-full bg-rose-500 live-pulse"></span><span class="font-bold text-white">${c.name}</span></div><span class="text-[10px] text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded font-mono">LIVE</span></div>
            <div class="relative w-full h-56 flex items-center justify-center" style="background:${bg[idx%bg.length]}">
                ${c.stream_url?`<iframe src="${c.stream_url}" class="w-full h-full border-0"></iframe>`:`<div class="text-center space-y-2"><i class="fa-solid fa-video text-rose-400 text-3xl"></i><p class="text-white font-bold text-xs">${loc.name}</p><p class="text-[10px] text-emerald-400">RTSP/HLS 30FPS</p></div>`}
            </div>
            <div class="bg-slate-950 p-2 flex justify-between items-center text-xs">
                <button onclick="captureCameraSnapshot('${c.id}')" class="px-3 py-1 bg-rose-600/20 text-rose-300 font-bold rounded-xl border border-rose-500/30"><i class="fa-solid fa-camera mr-1"></i>Chụp</button>
                ${db.currentRole==='owner'?`<button onclick="deleteCamera('${c.id}')" class="text-rose-400 p-1"><i class="fa-solid fa-trash"></i></button>`:''}
            </div>
        </div>`;
    }).join('');
}
function openAddCameraModal() { document.getElementById('cameraForm').reset(); document.getElementById('camLocationSelect').innerHTML = db.locations.map(l=>`<option value="${l.id}">${l.name}</option>`).join(''); openModal('cameraModal'); }
async function handleSaveCamera(e) { 
    e.preventDefault(); 
    const newCam = { id:'cam-'+Date.now(), name:document.getElementById('camNameInput').value, location_id:document.getElementById('camLocationSelect').value, type:document.getElementById('camTypeSelect').value, stream_url:document.getElementById('camStreamUrlInput').value };
    db.cameras.push(newCam); 
    saveLocalState(); closeModal('cameraModal'); renderCameras(); showToast('Thêm camera thành công!'); 
    if(supabaseClient) await supabaseClient.from('cameras').insert([newCam]);
}
function deleteCamera(id) { 
    showConfirmModal('Xóa Camera', 'Khẳng định xóa?', async ()=>{
        db.cameras=db.cameras.filter(c=>c.id!==id); saveLocalState(); renderCameras(); showToast('Đã xóa!');
        if(supabaseClient) await supabaseClient.from('cameras').delete().eq('id',id);
    }); 
}
async function captureCameraSnapshot(id) {
    const cam = db.cameras.find(c=>c.id===id); if(!cam) return;
    showToast('Đang chụp và tải ảnh lên Cloud...', 'info');
    const cvs = document.createElement('canvas'); cvs.width=640; cvs.height=360; const ctx = cvs.getContext('2d');
    
    const vnNow = getVNTime();
    const timeStr = String(vnNow.getHours()).padStart(2,'0') + ':' + String(vnNow.getMinutes()).padStart(2,'0') + ' - ' + String(vnNow.getDate()).padStart(2,'0') + '/' + String(vnNow.getMonth()+1).padStart(2,'0') + '/' + vnNow.getFullYear();

    ctx.fillStyle='#0f172a'; ctx.fillRect(0,0,640,360); ctx.fillStyle='#10b981'; ctx.font='bold 20px Inter'; ctx.fillText('CAMERA SNAPSHOT',30,50); ctx.fillStyle='#fff'; ctx.font='14px Inter'; ctx.fillText(cam.name,30,85); ctx.fillText(timeStr,30,110);
    
    let imgUrls = [];
    const base64DataWithPrefix = cvs.toDataURL('image/jpeg', 0.8);
    const base64Data = base64DataWithPrefix.split(',')[1];
    
    try {
        const payloadJSON = JSON.stringify({
            file: base64Data,
            data: base64Data,
            base64: base64Data,
            filename: `CameraSnapshot_${Date.now()}_${cam.name.replace(/[^a-zA-Z0-9]/g, '')}.jpg`,
            mimeType: "image/jpeg"
        });
        
        // Gửi request tới Google Drive Apps Script
        const response = await fetch(googleDriveScriptUrl, { 
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=utf-8" // Tránh bị lỗi chặn CORS preflight OPTIONS
            },
            body: payloadJSON 
        });
        
        const textResult = await response.text();
        let driveLink = null;
        
        if (textResult.trim().startsWith("http")) {
            driveLink = textResult.trim();
        } else {
            try {
                const result = JSON.parse(textResult);
                driveLink = result.link || result.url || result.fileUrl || result.webViewLink || (result.data && result.data.link) || result.id;
                if (!driveLink && result.status === 'success') driveLink = result.url;
            } catch (err) {
                console.warn("Google Drive không trả về JSON hợp lệ:", textResult.substring(0, 150));
            }
        }
        
        if (driveLink) {
            imgUrls.push(driveLink);
        } else {
            console.error("Lỗi Google Drive:", textResult);
            // Fallback to local Base64 if Drive upload fails
            imgUrls.push(base64DataWithPrefix);
            showToast('Lỗi Drive, lưu trữ ảnh cục bộ!', 'error');
        }
    } catch (e) {
        console.error("Lỗi kết nối upload:", e);
        // Fallback to local Base64 if fetch fails
        imgUrls.push(base64DataWithPrefix);
        showToast('Lỗi kết nối, lưu trữ ảnh cục bộ!', 'error');
    }
    
    const newLog = {id:'log-'+Date.now(), batch_id:db.batches[0]?.id||'', action_type:'Chụp Snapshot Camera', log_date:getVNDateTimeString(), description:`Ảnh chụp từ ${cam.name}`, created_by:db.currentUser?.name, image_urls: imgUrls };
    db.logs.push(newLog);
    saveLocalState(); renderLogs(); 
    if (imgUrls[0] && imgUrls[0].startsWith('http')) {
        showToast('Đã lưu ảnh vào Drive & Nhật ký!', 'success');
    }
    if(supabaseClient) await supabaseClient.from('logs').insert([newLog]);
}

function renderLocationsTable() {
    const tbody = document.getElementById('locationsTableBody'); if(!tbody) return;
    if(db.locations.length===0){tbody.innerHTML='<tr><td colspan="4" class="p-4 text-center">Chưa có dữ liệu.</td></tr>'; return;}
    
    // Map loại tiếng Anh sang tiếng Việt để hiển thị và sắp xếp
    const typeMap = { 'field': 'Thửa đất ngoài trời', 'greenhouse': 'Nhà màng / Kính', 'barn': 'Khu Chuồng', 'pond': 'Ao / Bể' };
    
    // Logic sắp xếp: Gom nhóm theo Loại (ABC) -> Sắp xếp Tên vị trí (ABC)
    const sortedLocs = [...db.locations].sort((a, b) => {
        const typeA = typeMap[a.type] || a.type;
        const typeB = typeMap[b.type] || b.type;
        
        const typeCompare = typeA.localeCompare(typeB, 'vi');
        if (typeCompare !== 0) return typeCompare;
        
        return a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' });
    });

    tbody.innerHTML = sortedLocs.map(l => `<tr class="hover:bg-slate-50"><td class="p-4 font-bold">${l.name}</td><td class="p-4">${typeMap[l.type] || l.type}</td><td class="p-4 font-medium">${l.area ? l.area + ' m²' : '---'}</td><td class="p-4 text-right">${db.currentRole==='owner'?`<button onclick="openEditLocationModal('${l.id}')" class="text-indigo-600 mr-2"><i class="fa-solid fa-pen"></i></button><button onclick="deleteLocation('${l.id}')" class="text-rose-600"><i class="fa-solid fa-trash"></i></button>`:''}</td></tr>`).join('');
}
function openAddLocationModal() { if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error'); document.getElementById('locationForm').reset(); document.getElementById('locEditIdInput').value=''; document.getElementById('locationModalTitle').innerText='Thêm Khu Vực'; openModal('locationModal'); }
function openEditLocationModal(id) { if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error'); const l = db.locations.find(x=>x.id===id); if(!l) return; document.getElementById('locEditIdInput').value=l.id; document.getElementById('locNameInput').value=l.name; document.getElementById('locTypeSelect').value=l.type; document.getElementById('locAreaInput').value=l.area||''; document.getElementById('locationModalTitle').innerText='Sửa Khu Vực'; openModal('locationModal'); }
async function handleSaveLocation(e) {
    e.preventDefault();
    if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error'); 
    const id=document.getElementById('locEditIdInput').value, name=document.getElementById('locNameInput').value, type=document.getElementById('locTypeSelect').value, area=document.getElementById('locAreaInput').value; 
    
    if(id){
        const idx=db.locations.findIndex(x=>x.id===id); 
        if(idx!==-1){
            db.locations[idx].name=name; db.locations[idx].type=type; db.locations[idx].area=area;
            if (supabaseClient) {
                 const { error } = await supabaseClient.from('locations').update({ name, type, area }).eq('id', id);
                 if (error) console.error("Lỗi Supabase Update Location:", error);
            }
        }
    } else {
        const newLoc = {id:'loc-'+Date.now(),name,type,area};
        db.locations.push(newLoc);
        if (supabaseClient) {
             const { error } = await supabaseClient.from('locations').insert([newLoc]);
             if (error) console.error("Lỗi Supabase Insert Location:", error);
        }
    } 
    saveLocalState(); closeModal('locationModal'); renderLocationsTable(); 
}
function deleteLocation(id) {
    if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error');
    showConfirmModal('Xóa Khu Vực', 'Xác nhận xóa?', async ()=>{
        db.locations=db.locations.filter(x=>x.id!==id); 
        saveLocalState(); 
        renderLocationsTable();
        if (supabaseClient) {
             const { error } = await supabaseClient.from('locations').delete().eq('id', id);
             if (error) console.error("Lỗi Supabase Delete Location:", error);
        }
    }); 
}

function renderUsersTable() {
    const tbody = document.getElementById('usersTableBody'); if(!tbody) return;
    
    // Logic sắp xếp ưu tiên Admin cấp cao -> Role -> Tên
    const roleOrder = { 'owner': 1, 'worker': 2, 'viewer': 3 };
    const sortedUsers = [...db.users].sort((a, b) => {
        // Ưu tiên 1: alistar982k@gmail.com luôn nằm trên cùng
        if (a.email === 'alistar982k@gmail.com') return -1;
        if (b.email === 'alistar982k@gmail.com') return 1;
        
        // Ưu tiên 2: Xếp theo chức vụ Owner -> Worker -> Viewer
        const roleDiff = (roleOrder[a.role] || 99) - (roleOrder[b.role] || 99);
        if (roleDiff !== 0) return roleDiff;
        
        // Ưu tiên 3: Xếp theo tên chữ cái ABC
        return a.name.localeCompare(b.name, 'vi');
    });

    tbody.innerHTML = sortedUsers.map(u => {
        const isSuperAdmin = u.email === 'alistar982k@gmail.com';
        const canModify = db.currentRole === 'owner' && (!isSuperAdmin || db.currentUser?.email === 'alistar982k@gmail.com');
        return `<tr class="hover:bg-slate-50"><td class="p-4 font-bold">${u.name}</td><td class="p-4">${u.email}</td><td class="p-4"><span class="role-badge-${u.role} px-2 py-0.5 rounded text-[10px] font-bold uppercase">${u.role}</span></td><td class="p-4 text-right">${canModify ? `<button onclick="openEditUserModal('${u.id}')" class="text-indigo-600 mr-3"><i class="fa-solid fa-pen"></i></button><button onclick="deleteUser('${u.id}')" class="text-rose-600"><i class="fa-solid fa-trash"></i></button>` : ''}</td></tr>`;
    }).join('');
}
function openAddUserModal() { 
    document.getElementById('userForm').reset(); 
    document.getElementById('userEditIdInput').value=''; 
    document.getElementById('userEmailInput').disabled = false;
    document.getElementById('userModalTitle').innerText = 'Cấp Tài Khoản Mới';
    openModal('userModal'); 
}
function openEditUserModal(id) {
    const u = db.users.find(x => x.id === id); if(!u) return;
    if (u.email === 'alistar982k@gmail.com' && db.currentUser?.email !== 'alistar982k@gmail.com') return showToast('Không có quyền sửa tài khoản Admin cấp cao!', 'error');
    document.getElementById('userForm').reset(); 
    document.getElementById('userEditIdInput').value = u.id;
    document.getElementById('userNameInput').value = u.name;
    document.getElementById('userEmailInput').value = u.email;
    document.getElementById('userEmailInput').disabled = true; // Khóa email khi sửa để tránh lệch với Auth
    document.getElementById('userRoleSelect').value = u.role;
    document.getElementById('userModalTitle').innerText = 'Sửa Phân Quyền Tài Khoản';
    openModal('userModal');
}

async function handleSaveUser(e) {
    e.preventDefault();
    if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error'); 
    
    const id = document.getElementById('userEditIdInput').value;
    const name = document.getElementById('userNameInput').value;
    const email = document.getElementById('userEmailInput').value; 
    const role = document.getElementById('userRoleSelect').value; 
    
    if (id) {
        const u = db.users.find(x => x.id === id);
        if (u && u.email === 'alistar982k@gmail.com' && db.currentUser?.email !== 'alistar982k@gmail.com') {
            return showToast('Không có quyền sửa tài khoản Admin cấp cao!', 'error');
        }
        const idx = db.users.findIndex(x => x.id === id);
        if (idx !== -1) {
            db.users[idx].name = name;
            db.users[idx].role = role;
            if(supabaseClient) {
                const { error } = await supabaseClient.from('users').update({ name, role }).eq('id', id);
                if(error) console.error("Lỗi Supabase Update User:", error);
            }
        }
        showToast('Đã cập nhật thông tin tài khoản!');
    } else {
        const newUser = {id:'u-'+Date.now(), name: name, username: email, email: email, password: '***', role: role};
        db.users.push(newUser);
        if(supabaseClient) {
            const { error } = await supabaseClient.from('users').insert([newUser]);
            if(error) console.error("Lỗi Supabase Insert User:", error);
        }
        showToast('Đã thêm nhân viên! Họ có thể đăng nhập ngay bằng nút Google.');
    }
    
    saveLocalState(); 
    closeModal('userModal'); 
    renderUsersTable(); 
}
function deleteUser(id) {
    if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error');
    const u = db.users.find(x => x.id === id);
    if (u && u.email === 'alistar982k@gmail.com' && db.currentUser?.email !== 'alistar982k@gmail.com') {
        return showToast('Không có quyền xóa tài khoản Admin cấp cao!', 'error');
    }
    showConfirmModal('Xóa Tài Khoản', 'Xác nhận xóa? (Lưu ý chỉ xóa Profile, không xóa Auth)', async ()=>{
        db.users=db.users.filter(x=>x.id!==id); saveLocalState(); renderUsersTable(); showToast('Đã xóa tài khoản!');
        if(supabaseClient) {
            const { error } = await supabaseClient.from('users').delete().eq('id', id);
            if(error) console.error("Lỗi Supabase Delete User:", error);
        }
    }); 
}

function openExportReportModal() { openModal('exportReportModal'); }

// HÀM TẠO DỮ LIỆU LÔ CANH TÁC CÓ ÁP DỤNG SORT THÔNG MINH ABC VÀ NHÓM THEO YÊU CẦU
function buildReportData() {
    const isOwner = db.currentRole === 'owner';
    const batchOrder = { 'caynganngay': 1, 'caylaunam': 2, 'giasuc': 3, 'giacam': 4, 'canuocngot': 5, 'dacsan': 6 };

    const sortedBatches = [...(db.batches || [])].filter(b => b.status !== 'harvested').sort((a, b) => {
        const catA = db.categories.find(c => c.id === a.category_id) || {};
        const catB = db.categories.find(c => c.id === b.category_id) || {};
        const weightA = batchOrder[catA.subtype] || 99;
        const weightB = batchOrder[catB.subtype] || 99;
        if (weightA !== weightB) return weightA - weightB;
        const nameA = catA.name || '';
        const nameB = catB.name || '';
        if (nameA.localeCompare(nameB, 'vi') !== 0) return nameA.localeCompare(nameB, 'vi');
        return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' });
    });

    return sortedBatches.map(b => {
        const cat = db.categories.find(c => c.id === b.category_id) || {};
        const loc = db.locations.find(l => l.id === b.location_id) || {};
        const row = {
            'Mã Lô/Lứa': b.code,
            'Giống/Loài': cat.name || 'N/A',
            'Vị trí': loc.name || 'N/A',
            'Số lượng': b.initial_quantity,
            'Sản lượng': b.yield_amount || ''
        };
        if (isOwner) {
            row['Chi Phí'] = Number(b.total_cost || 0);
            row['Dự Thu'] = Number(b.estimated_revenue || 0);
            row['Lợi Nhuận'] = Number(b.estimated_revenue || 0) - Number(b.total_cost || 0);
        }
        return row;
    });
}

function exportReportExcel() {
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel đang tải, thử lại sau 2 giây!', 'info');
    const isOwner = db.currentRole === 'owner';
    const isViewer = db.currentRole === 'viewer';
    const batchData = buildReportData();

    const invOrder = { 'seed': 1, 'fertilizer': 2, 'tool': 3, 'feed': 4 };
    const sortedInventory = [...(db.inventory || [])].sort((a, b) => {
        const weightA = invOrder[a.category] || 99;
        const weightB = invOrder[b.category] || 99;
        if (weightA !== weightB) return weightA - weightB;
        return a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' });
    });

    const inventoryData = isViewer ? [] : sortedInventory.map(i => {
        const row = {
            'Vật tư': i.name,
            'Danh mục': i.category === 'seed' ? 'Cây Giống' : i.category === 'fertilizer' ? 'Phân Bón & Thuốc' : i.category === 'tool' ? 'Dụng Cụ' : 'Thức Ăn',
            'Số lượng': i.quantity + ' ' + (i.unit || '')
        };
        if (isOwner) row['Thành tiền'] = Number(i.quantity || 0) * Number(i.unit_price || 0);
        return row;
    });

    const ledgerData = isOwner ? (db.ledger || []).map(l => ({
        'Ngày': formatDateStandard(l.date),
        'Loại': l.type === 'expense' ? 'Khoản Chi' : 'Khoản Thu',
        'Nội dung': l.category,
        'Số tiền': l.type === 'expense' ? -Number(l.amount || 0) : Number(l.amount || 0)
    })) : [];

    if (batchData.length === 0 && inventoryData.length === 0 && ledgerData.length === 0) {
        return showToast('Không có dữ liệu!', 'error');
    }

    const wb = XLSX.utils.book_new();
    if (batchData.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(batchData), "Lo_Canh_Tac");
    if (inventoryData.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inventoryData), "Nha_Kho");
    if (isOwner && ledgerData.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledgerData), "So_Quy");

    if (isOwner) {
        let ledInc = 0, ledExp = 0, activeCost = 0, activeRev = 0;
        (db.ledger || []).forEach(l => { if (l.type === 'expense') ledExp += Number(l.amount || 0); else ledInc += Number(l.amount || 0); });
        (db.batches || []).filter(b => b.status !== 'harvested').forEach(b => {
            activeCost += Number(b.total_cost || 0);
            activeRev += Number(b.estimated_revenue || 0);
        });
        const summaryData = [
            { 'Hạng Mục': 'Sổ Quỹ Thực Tế', 'Chi Phí / Thực Chi': ledExp, 'Doanh Thu / Thực Thu': ledInc, 'Chênh Lệch / Lợi Nhuận': ledInc - ledExp },
            { 'Hạng Mục': 'Kế Hoạch Lô Đang Nuôi', 'Chi Phí / Thực Chi': activeCost, 'Doanh Thu / Thực Thu': activeRev, 'Chênh Lệch / Lợi Nhuận': activeRev - activeCost }
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), "Tong_Hop");
    }

    XLSX.writeFile(wb, `BaoCao_OngDucFarm_${getVNDateString()}.xlsx`);
    closeModal('exportReportModal');
}

function exportReportPDF() {
    if (typeof html2pdf === 'undefined') return showToast('Thư viện PDF đang tải, thử lại sau 2 giây!', 'info');
    showToast('Đang tạo PDF...', 'info');
    const isOwner = db.currentRole === 'owner';
    const isViewer = db.currentRole === 'viewer';

    let htmlContent = `<div style="font-family: Arial, sans-serif; padding: 20px;">`;
    htmlContent += `<h1 style="text-align: center; color: #064e3b; margin-bottom: 5px;">BÁO CÁO TỔNG HỢP ÔNG ĐỨC FARM</h1>`;
    htmlContent += `<p style="text-align: center; font-size: 12px; color: #64748b; margin-bottom: 20px;">Ngày xuất: ${getReportTimeString()}</p>`;

    if (isOwner) {
        let ledInc = 0, ledExp = 0, activeCost = 0, activeRev = 0;
        (db.ledger || []).forEach(l => { if (l.type === 'expense') ledExp += Number(l.amount || 0); else ledInc += Number(l.amount || 0); });
        (db.batches || []).filter(b => b.status !== 'harvested').forEach(b => {
            activeCost += Number(b.total_cost || 0);
            activeRev += Number(b.estimated_revenue || 0);
        });
        htmlContent += `<h2 style="font-size: 15px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 5px; margin-top: 16px;">1. TỔNG QUAN TÀI CHÍNH (TÁCH RÕ THỰC TẾ & KẾ HOẠCH)</h2>`;
        htmlContent += `<table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 15px;">`;
        htmlContent += `<tr style="background: #f1f5f9;"><th style="border: 1px solid #cbd5e1; padding: 7px;">Hạng Mục</th><th style="border: 1px solid #cbd5e1; padding: 7px;">Chi Phí / Thực Chi</th><th style="border: 1px solid #cbd5e1; padding: 7px;">Doanh Thu / Thực Thu</th><th style="border: 1px solid #cbd5e1; padding: 7px;">Lãi / Lỗ</th></tr>`;
        htmlContent += `<tr><td style="border: 1px solid #cbd5e1; padding: 7px; font-weight: bold;">Dòng Tiền Thực Tế (Sổ Quỹ)</td><td style="border: 1px solid #cbd5e1; padding: 7px; text-align: right; color: #e11d48; font-weight: bold;">${formatCurrency(ledExp)}</td><td style="border: 1px solid #cbd5e1; padding: 7px; text-align: right; color: #16a34a; font-weight: bold;">${formatCurrency(ledInc)}</td><td style="border: 1px solid #cbd5e1; padding: 7px; text-align: right; font-weight: bold;">${formatCurrency(ledInc - ledExp)}</td></tr>`;
        htmlContent += `<tr><td style="border: 1px solid #cbd5e1; padding: 7px; font-weight: bold;">Kế Hoạch Lô Đang Nuôi</td><td style="border: 1px solid #cbd5e1; padding: 7px; text-align: right; color: #e11d48; font-weight: bold;">${formatCurrency(activeCost)}</td><td style="border: 1px solid #cbd5e1; padding: 7px; text-align: right; color: #16a34a; font-weight: bold;">${formatCurrency(activeRev)}</td><td style="border: 1px solid #cbd5e1; padding: 7px; text-align: right; font-weight: bold;">${formatCurrency(activeRev - activeCost)}</td></tr>`;
        htmlContent += `</table>`;
    }

    const batches = buildReportData();
    if (batches.length > 0) {
        htmlContent += `<h2 style="font-size: 15px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 5px; margin-top: 16px;">DANH SÁCH LÔ CANH TÁC ĐANG NUÔI TRỒNG</h2>`;
        htmlContent += `<table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 15px;">`;
        htmlContent += `<tr style="background: #f8fafc;"><th style="border: 1px solid #e2e8f0; padding: 6px;">Mã Lô</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Giống</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Vị trí</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Số Lượng</th>${isOwner ? '<th style="border: 1px solid #e2e8f0; padding: 6px;">Chi Phí</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Dự Thu</th>' : ''}</tr>`;
        batches.forEach(b => {
            htmlContent += `<tr><td style="border: 1px solid #e2e8f0; padding: 6px; font-weight: bold;">${escapeHtmlText(b['Mã Lô/Lứa'])}</td><td style="border: 1px solid #e2e8f0; padding: 6px;">${escapeHtmlText(b['Giống/Loài'])}</td><td style="border: 1px solid #e2e8f0; padding: 6px;">${escapeHtmlText(b['Vị trí'])}</td><td style="border: 1px solid #e2e8f0; padding: 6px; text-align: center;">${formatNumber(b['Số lượng'])}</td>${isOwner ? `<td style="border: 1px solid #e2e8f0; padding: 6px; text-align: right; color: #e11d48;">${formatNumber(b['Chi Phí'])}</td><td style="border: 1px solid #e2e8f0; padding: 6px; text-align: right; color: #16a34a;">${formatNumber(b['Dự Thu'])}</td>` : ''}</tr>`;
        });
        htmlContent += `</table>`;
    }

    if (!isViewer && db.inventory && db.inventory.length > 0) {
        const invOrder = { 'seed': 1, 'fertilizer': 2, 'tool': 3, 'feed': 4 };
        const sortedInventory = [...db.inventory].sort((a, b) => {
            const weightA = invOrder[a.category] || 99;
            const weightB = invOrder[b.category] || 99;
            if (weightA !== weightB) return weightA - weightB;
            return a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' });
        });
        htmlContent += `<h2 style="font-size: 15px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 5px; margin-top: 16px;">TỒN KHO VẬT TƯ</h2>`;
        htmlContent += `<table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 15px;">`;
        htmlContent += `<tr style="background: #f8fafc;"><th style="border: 1px solid #e2e8f0; padding: 6px;">Tên Vật Tư</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Số Lượng</th>${isOwner ? '<th style="border: 1px solid #e2e8f0; padding: 6px;">Tổng Tiền</th>' : ''}</tr>`;
        sortedInventory.forEach(i => {
            htmlContent += `<tr><td style="border: 1px solid #e2e8f0; padding: 6px;">${escapeHtmlText(i.name)}</td><td style="border: 1px solid #e2e8f0; padding: 6px; text-align: center;">${i.quantity} ${escapeHtmlText(i.unit || '')}</td>${isOwner ? `<td style="border: 1px solid #e2e8f0; padding: 6px; text-align: right;">${formatNumber(Number(i.quantity || 0) * Number(i.unit_price || 0))}</td>` : ''}</tr>`;
        });
        htmlContent += `</table>`;
    }

    if (isOwner && db.ledger && db.ledger.length > 0) {
        htmlContent += `<h2 style="font-size: 15px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 5px; margin-top: 16px;">SỔ QUỸ THU CHI</h2>`;
        htmlContent += `<table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 15px;">`;
        htmlContent += `<tr style="background: #f8fafc;"><th style="border: 1px solid #e2e8f0; padding: 6px;">Ngày</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Hạng Mục</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Khoản Chi</th><th style="border: 1px solid #e2e8f0; padding: 6px;">Khoản Thu</th></tr>`;
        db.ledger.slice().sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(l => {
            const isExp = l.type === 'expense';
            htmlContent += `<tr><td style="border: 1px solid #e2e8f0; padding: 6px;">${formatDateStandard(l.date)}</td><td style="border: 1px solid #e2e8f0; padding: 6px;">${escapeHtmlText(l.category)}</td><td style="border: 1px solid #e2e8f0; padding: 6px; text-align: right; color: #e11d48;">${isExp ? formatNumber(l.amount) : ''}</td><td style="border: 1px solid #e2e8f0; padding: 6px; text-align: right; color: #16a34a;">${!isExp ? formatNumber(l.amount) : ''}</td></tr>`;
        });
        htmlContent += `</table>`;
    }

    htmlContent += `</div>`;

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;
    document.body.appendChild(tempDiv);

    const opt = {
        margin: 10,
        filename: `BaoCao_OngDucFarm_${getVNDateString()}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(tempDiv).save().then(() => {
        document.body.removeChild(tempDiv);
        closeModal('exportReportModal');
        showToast('Đã lưu PDF!', 'success');
    }).catch(err => {
        console.error("Lỗi xuất PDF: ", err);
        document.body.removeChild(tempDiv);
        showToast('Lỗi khi tạo PDF!', 'error');
    });
}
function openDriveConfigModal() { if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error'); document.getElementById('googleDriveUrlInput').value=googleDriveScriptUrl; openModal('driveConfigModal'); }
function saveDriveConfig() { googleDriveScriptUrl = document.getElementById('googleDriveUrlInput').value; localStorage.setItem('ongducfarm_drive_url', googleDriveScriptUrl); closeModal('driveConfigModal'); showToast('Đã lưu cấu hình!'); }

function openImageLightbox(src, cap) { document.getElementById('lightboxImage').src=src; document.getElementById('lightboxCaption').innerHTML=cap; openModal('imageLightboxModal'); }



function downloadBackupJSON() {
    if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền sao lưu!', 'error');
    const d = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(db));
    const a = document.createElement('a'); a.href = d; a.download = 'Backup_OngDucFarm.json'; document.body.appendChild(a); a.click(); a.remove(); showToast('Tải xuống bản sao lưu thành công!');
}

// Tự động sắp xếp từ A-Z 63 tỉnh thành Việt Nam
const provinceList = [
    { id: 'angiang', name: 'An Giang', lat: 10.3711, lon: 105.4364 },
    { id: 'bariavungtau', name: 'Bà Rịa - Vũng Tàu', lat: 10.4973, lon: 107.1682 },
    { id: 'bacgiang', name: 'Bắc Giang', lat: 21.2731, lon: 106.1946 },
    { id: 'backan', name: 'Bắc Kạn', lat: 22.1470, lon: 105.8348 },
    { id: 'baclieu', name: 'Bạc Liêu', lat: 9.2941, lon: 105.7278 },
    { id: 'bacninh', name: 'Bắc Ninh', lat: 21.1861, lon: 106.0763 },
    { id: 'bentre', name: 'Bến Tre', lat: 10.2449, lon: 106.3753 },
    { id: 'binhdinh', name: 'Bình Định', lat: 13.7772, lon: 109.2274 },
    { id: 'binhduong', name: 'Bình Dương', lat: 11.1667, lon: 106.6667 },
    { id: 'binhphuoc', name: 'Bình Phước', lat: 11.7500, lon: 106.9167 },
    { id: 'binhthuan', name: 'Bình Thuận', lat: 11.1000, lon: 108.2833 },
    { id: 'camau', name: 'Cà Mau', lat: 9.1769, lon: 105.1500 },
    { id: 'cantho', name: 'Cần Thơ', lat: 10.0299, lon: 105.7706 },
    { id: 'caobang', name: 'Cao Bằng', lat: 22.6667, lon: 106.2500 },
    { id: 'danang', name: 'Đà Nẵng', lat: 16.0678, lon: 108.2208 },
    { id: 'daklak', name: 'Đắk Lắk', lat: 12.6667, lon: 108.0000 },
    { id: 'daknong', name: 'Đắk Nông', lat: 12.2167, lon: 107.7167 },
    { id: 'dienbien', name: 'Điện Biên', lat: 21.3833, lon: 103.0167 },
    { id: 'dongnai', name: 'Đồng Nai', lat: 11.0000, lon: 107.0000 },
    { id: 'dongthap', name: 'Đồng Tháp', lat: 10.4667, lon: 105.6333 },
    { id: 'gialai', name: 'Gia Lai', lat: 13.8833, lon: 108.0500 },
    { id: 'hagiang', name: 'Hà Giang', lat: 22.8167, lon: 104.9833 },
    { id: 'hanam', name: 'Hà Nam', lat: 20.5333, lon: 105.9167 },
    { id: 'hanoi', name: 'Hà Nội', lat: 21.0285, lon: 105.8542 },
    { id: 'hatinh', name: 'Hà Tĩnh', lat: 18.3333, lon: 105.9000 },
    { id: 'haiduong', name: 'Hải Dương', lat: 20.9333, lon: 106.3167 },
    { id: 'haiphong', name: 'Hải Phòng', lat: 20.8648, lon: 106.6835 },
    { id: 'haugiang', name: 'Hậu Giang', lat: 9.7833, lon: 105.6500 },
    { id: 'hoabinh', name: 'Hòa Bình', lat: 20.8167, lon: 105.3333 },
    { id: 'hungyen', name: 'Hưng Yên', lat: 20.8333, lon: 106.0000 },
    { id: 'khanhhoa', name: 'Khánh Hòa', lat: 12.2500, lon: 109.1833 },
    { id: 'kiengiang', name: 'Kiên Giang', lat: 10.0167, lon: 105.0833 },
    { id: 'kontum', name: 'Kon Tum', lat: 14.3500, lon: 108.0000 },
    { id: 'laichau', name: 'Lai Châu', lat: 22.3833, lon: 103.4667 },
    { id: 'lamdong', name: 'Lâm Đồng', lat: 11.5833, lon: 108.1333 },
    { id: 'langson', name: 'Lạng Sơn', lat: 21.8333, lon: 106.7500 },
    { id: 'laocai', name: 'Lào Cai', lat: 22.4833, lon: 103.9667 },
    { id: 'longan', name: 'Long An', lat: 10.5333, lon: 106.1667 },
    { id: 'namdinh', name: 'Nam Định', lat: 20.4333, lon: 106.1667 },
    { id: 'nghean', name: 'Nghệ An', lat: 19.3333, lon: 104.9000 },
    { id: 'ninhbinh', name: 'Ninh Bình', lat: 20.2500, lon: 105.9667 },
    { id: 'ninhthuan', name: 'Ninh Thuận', lat: 11.5833, lon: 108.9833 },
    { id: 'phutho', name: 'Phú Thọ', lat: 21.3167, lon: 105.2167 },
    { id: 'phuyen', name: 'Phú Yên', lat: 13.0833, lon: 109.0833 },
    { id: 'quangbinh', name: 'Quảng Bình', lat: 17.4833, lon: 106.2333 },
    { id: 'quangnam', name: 'Quảng Nam', lat: 15.5833, lon: 108.0000 },
    { id: 'quangngai', name: 'Quảng Ngãi', lat: 15.1167, lon: 108.8000 },
    { id: 'quangninh', name: 'Quảng Ninh', lat: 21.2500, lon: 107.3333 },
    { id: 'quangtri', name: 'Quảng Trị', lat: 16.7500, lon: 107.1833 },
    { id: 'soctrang', name: 'Sóc Trăng', lat: 9.6000, lon: 105.9833 },
    { id: 'sonla', name: 'Sơn La', lat: 21.3333, lon: 103.9000 },
    { id: 'tayninh', name: 'Tây Ninh', lat: 11.3000, lon: 106.1000 },
    { id: 'thaibinh', name: 'Thái Bình', lat: 20.4500, lon: 106.3333 },
    { id: 'thainguyen', name: 'Thái Nguyên', lat: 21.6000, lon: 105.8167 },
    { id: 'thanhhoa', name: 'Thanh Hóa', lat: 20.0667, lon: 105.3000 },
    { id: 'thuathienhue', name: 'Thừa Thiên Huế', lat: 16.4667, lon: 107.6000 },
    { id: 'tiengiang', name: 'Tiền Giang', lat: 10.4167, lon: 106.3333 },
    { id: 'hcm', name: 'TP Hồ Chí Minh', lat: 10.8231, lon: 106.6297 },
    { id: 'travinh', name: 'Trà Vinh', lat: 9.8167, lon: 106.2999 },
    { id: 'tuyenquang', name: 'Tuyên Quang', lat: 22.0667, lon: 105.2667 },
    { id: 'vinhlong', name: 'Vĩnh Long', lat: 10.2500, lon: 105.9667 },
    { id: 'vinhphuc', name: 'Vĩnh Phúc', lat: 21.3000, lon: 105.6000 },
    { id: 'yenbai', name: 'Yên Bái', lat: 21.7167, lon: 104.8667 }
].sort((a,b) => a.name.localeCompare(b.name, 'vi'));

function populateWeatherDropdown() { document.getElementById('weatherLocationSelect').innerHTML = provinceList.map(p => `<option value="${p.id}" ${p.id === 'tayninh' ? 'selected' : ''}>📍 ${p.name}</option>`).join(''); }

async function loadWeatherData() {
    const locKey = document.getElementById('weatherLocationSelect')?.value || 'tayninh';
    const targetLoc = provinceList.find(p => p.id === locKey) || provinceList.find(p => p.id === 'tayninh');
    document.getElementById('w-city-display').innerText = targetLoc.name;
    document.getElementById('w-desc').innerText = 'Đang cập nhật dữ liệu...';
    try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${targetLoc.lat}&longitude=${targetLoc.lon}&current=temperature_2m,relative_humidity_2m,rain,wind_speed_10m&timezone=Asia%2FBangkok`);
        const data = await res.json();
        const temp = Math.round(data.current.temperature_2m);
        const hum = data.current.relative_humidity_2m;
        const rain = data.current.rain;
        const wind = data.current.wind_speed_10m;

        document.getElementById('w-temp').innerText = temp;
        document.getElementById('w-humidity').innerText = `${hum} %`;
        document.getElementById('w-rain').innerText = `${rain} mm`;
        document.getElementById('w-wind').innerText = `${wind} km/h`;

        const iconEl = document.getElementById('w-icon');
        const descEl = document.getElementById('w-desc');
        if (rain > 0) {
            iconEl.className = 'fa-solid fa-cloud-showers-heavy text-4xl text-sky-300';
            descEl.innerText = 'Đang có mưa — lưu ý thoát nước và phòng nấm bệnh.';
        } else if (hum >= 80) {
            iconEl.className = 'fa-solid fa-cloud-sun text-4xl text-amber-200';
            descEl.innerText = 'Độ ẩm cao, trời râm mát — theo dõi nấm lá/rễ.';
        } else if (temp >= 34) {
            iconEl.className = 'fa-solid fa-temperature-high text-4xl text-rose-300';
            descEl.innerText = 'Nắng nóng — nên tăng cường tưới và che mát chuồng trại.';
        } else {
            iconEl.className = 'fa-solid fa-sun text-4xl text-amber-300';
            descEl.innerText = 'Thời tiết ổn định, thuận lợi cho canh tác.';
        }
    } catch (e) {
        document.getElementById('w-desc').innerText = 'Không thể kết nối trạm thời tiết. Vui lòng thử lại.';
    }
}

function renderTasks() {
    const container = document.getElementById('tasksContainer');
    if(!container) return;
    let tasks = db.tasks || [];
    if(db.currentRole === 'worker') { tasks = tasks.filter(t => t.assignee_id === db.currentUser?.id); }
    if(tasks.length === 0) { container.innerHTML = `<div class="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">Bạn không có công việc nào cần xử lý.</div>`; return; }
    container.innerHTML = tasks.sort((a,b)=>a.status==='completed'?1:-1).map(t => {
        const isCompleted = t.status === 'completed';
        const assignee = db.users.find(u => u.id === t.assignee_id)?.name || 'N/A';
        return `
            <div class="bg-white p-4 rounded-xl border ${isCompleted?'border-slate-100 opacity-60':'border-blue-200 shadow-sm'} flex items-center justify-between transition">
                <div class="flex items-center space-x-3">
                    <button onclick="completeTask('${t.id}')" ${isCompleted?'disabled':''} class="w-6 h-6 rounded-full border-2 ${isCompleted?'border-emerald-500 bg-emerald-500 text-white':'border-slate-300'} flex items-center justify-center text-xs">
                        ${isCompleted?'<i class="fa-solid fa-check"></i>':''}
                    </button>
                    <div>
                        <p class="font-bold ${isCompleted?'text-slate-500 line-through':'text-slate-800'} text-sm">${t.title}</p>
                        <p class="text-[10px] text-slate-400 mt-0.5"><i class="fa-solid fa-user text-slate-300 mr-1"></i>${assignee} &nbsp;|&nbsp; <i class="fa-regular fa-clock text-slate-300 mr-1"></i>Hạn: ${formatDateStandard(t.date)}</p>
                    </div>
                </div>
                ${db.currentRole==='owner' ? `<button onclick="deleteTask('${t.id}')" class="text-rose-400 hover:text-rose-600 p-2"><i class="fa-solid fa-trash-can"></i></button>` : ''}
            </div>
        `;
    }).join('');
}
function openAddTaskModal() { document.getElementById('taskTitleInput').value = ''; document.getElementById('taskDateInput').value = getVNDateString(); document.getElementById('taskAssigneeSelect').innerHTML = db.users.filter(u=>u.role!=='viewer').map(u=>`<option value="${u.id}">${u.name}</option>`).join(''); openModal('taskModal'); }
async function handleSaveTask(e) { 
    e.preventDefault(); 
    const newTask = { id: 'task-'+Date.now(), title: document.getElementById('taskTitleInput').value, assignee_id: document.getElementById('taskAssigneeSelect').value, date: document.getElementById('taskDateInput').value, status: 'pending' };
    db.tasks = db.tasks || []; db.tasks.push(newTask); saveLocalState(); closeModal('taskModal'); renderTasks(); showToast('Đã giao việc!'); 
    if(supabaseClient) await supabaseClient.from('tasks').insert([newTask]);
}
async function completeTask(id) { 
    const t = db.tasks.find(x=>x.id===id); 
    if(t) { 
        t.status='completed'; saveLocalState(); renderTasks(); showToast('Hoàn thành xuất sắc!','success'); 
        if(supabaseClient) await supabaseClient.from('tasks').update({status: 'completed'}).eq('id', id);
    } 
}
async function deleteTask(id) { 
    db.tasks = db.tasks.filter(x=>x.id!==id); saveLocalState(); renderTasks(); 
    if(supabaseClient) await supabaseClient.from('tasks').delete().eq('id', id);
}

function renderLedger() {
    const tbody = document.getElementById('ledgerTableBody'); const tfoot = document.getElementById('ledgerTableFooter');
    if(!tbody) return;
    if(!db.ledger || db.ledger.length===0) { tbody.innerHTML='<tr><td colspan="5" class="p-4 text-center">Chưa có giao dịch sổ quỹ chung.</td></tr>'; tfoot.innerHTML=''; return; }
    let totalExp=0, totalInc=0;
    tbody.innerHTML = db.ledger.sort((a,b)=>new Date(b.date)-new Date(a.date)).map(l => {
        const isExp = l.type==='expense'; if(isExp) totalExp+=Number(l.amount); else totalInc+=Number(l.amount);
        return `
            <tr class="hover:bg-slate-50">
                <td class="p-4 font-medium">${formatDateStandard(l.date)}</td>
                <td class="p-4">${isExp?'<span class="px-2 py-1 bg-rose-100 text-rose-700 rounded text-[10px] font-bold">Khoản Chi</span>':'<span class="px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold">Khoản Thu</span>'}</td>
                <td class="p-4 font-bold text-slate-800">${l.category} ${l.notes?`<span class="block font-normal text-[10px] text-slate-500">${l.notes}</span>`:''}</td>
                <td class="p-4 text-right font-bold ${isExp?'text-rose-600':'text-emerald-600'}">${isExp?'-':'+'} ${formatCurrency(l.amount)}</td>
                <td class="p-4 text-right"><button onclick="deleteLedger('${l.id}')" class="text-rose-400 hover:text-rose-600"><i class="fa-solid fa-trash"></i></button></td>
            </tr>
        `;
    }).join('');
    tfoot.innerHTML = `<tr><td colspan="3" class="p-4 font-black">TỔNG KẾT QUỸ CHUNG:</td><td class="p-4 text-right font-black"><span class="text-emerald-600">+${formatCurrency(totalInc)}</span><br><span class="text-rose-600">-${formatCurrency(totalExp)}</span></td><td></td></tr>`;
}
function openAddLedgerModal() { document.getElementById('ledgerForm').reset(); document.getElementById('ledgerDateInput').value=getVNDateString(); openModal('ledgerModal'); }
async function handleSaveLedger(e) {
    e.preventDefault();
    if (db.currentRole !== 'owner') return showToast('Chỉ Chủ trang trại mới có quyền!', 'error'); 
    const newLedger = { id: 'leg-'+Date.now(), type: document.getElementById('ledgerTypeSelect').value, date: document.getElementById('ledgerDateInput').value, category: document.getElementById('ledgerCategoryInput').value, amount: Number(document.getElementById('ledgerAmountInput').value), notes: document.getElementById('ledgerNotesInput').value };
    db.ledger = db.ledger || []; db.ledger.push(newLedger); saveLocalState(); closeModal('ledgerModal'); renderLedger(); renderDashboard(); if(typeof renderCashflow === "function") renderCashflow(); showToast('Đã lưu giao dịch!'); 

    if(supabaseClient) await supabaseClient.from('ledger').insert([newLedger]);
}
async function deleteLedger(id) { 
    showConfirmModal('Xóa Giao Dịch', 'Bạn có chắc chắn muốn xóa?', async () => {
        db.ledger = db.ledger.filter(x=>x.id!==id); 
        saveLocalState(); renderLedger(); renderDashboard(); if(typeof renderCashflow === "function") renderCashflow();
        showToast('Đã xóa giao dịch thành công!');
        if(supabaseClient) await supabaseClient.from('ledger').delete().eq('id', id);
    });
}

function navigateToInventory(categoryFilter) {
    if (db.currentRole === 'viewer') return showToast('Không có quyền truy cập Nhà Kho!', 'error');
    navigateTo('inventory'); filterInventoryTab(categoryFilter || 'all');
}
function filterInventoryTab(category) {
    db.inventoryFilter = category;
    ['all', 'seed', 'fertilizer', 'tool', 'feed'].forEach(t => {
        const btn = document.getElementById(`btn-inv-${t}`);
        if (btn) btn.className = t === category ? "pb-2 border-b-2 border-teal-600 text-teal-600 font-bold" : "pb-2 border-b-2 border-transparent text-slate-500 font-medium";
    });
    renderInventory();
}
function renderInventory() {
    const tbody = document.getElementById('inventoryTableBody'); if(!tbody) return;
    const kw = (document.getElementById('inventorySearchInput')?.value || '').trim().toLowerCase();
    let items = db.inventory || [];
    if (db.inventoryFilter !== 'all') items = items.filter(i => i.category === db.inventoryFilter);
    if (kw) items = items.filter(i => `${i.name || ''} ${i.notes || ''} ${i.unit || ''}`.toLowerCase().includes(kw));
    let sum = 0;
    if(items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center">Chưa có vật tư nào trong danh mục này.</td></tr>';
        document.getElementById('inventoryTableFooter').innerHTML = '';
        return;
    }
    tbody.innerHTML = items.map(item => {
        sum += Number(item.quantity) * Number(item.unit_price);
        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100">
                <td class="p-4 font-bold text-slate-800">${item.name} ${item.notes ? `<span class="block font-normal text-[10px] text-slate-500">${item.notes}</span>` : ''}</td>
                <td class="p-4">${item.category === 'seed' ? '🌱 Cây Giống' : item.category === 'fertilizer' ? '🧪 Phân Bón & Thuốc' : item.category === 'tool' ? '🛠️ Dụng Cụ' : '🌾 Thức Ăn'}</td>
                <td class="p-4 text-center font-bold text-teal-800">${item.quantity} ${item.unit || ''}</td>
                <td class="p-4 text-right">${formatCurrency(item.unit_price)}</td>
                <td class="p-4 text-right font-bold text-emerald-700">${formatCurrency(item.quantity * item.unit_price)}</td>
                <td class="p-4 text-right viewer-hide">
                    <button onclick="editInventoryItem('${item.id}')" class="text-indigo-600 mr-3"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteInventoryItem('${item.id}')" class="text-rose-500"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
    document.getElementById('inventoryTableFooter').innerHTML = `<tr><td colspan="4" class="p-4 font-black">TỔNG GIÁ TRỊ VẬT TƯ:</td><td class="p-4 text-right font-black text-emerald-700">${formatCurrency(sum)}</td><td></td></tr>`;
}
function openAddInventoryModal() { 
    document.getElementById('inventoryForm').reset(); 
    document.getElementById('invEditIdInput').value=''; 
    document.getElementById('inventoryModalTitle').innerHTML = '<i class="fa-solid fa-warehouse text-teal-600 mr-2"></i><span>Thêm Vật Tư Nhà Kho Mới</span>';
    openModal('inventoryModal'); 
}
function editInventoryItem(id) {
    const item = db.inventory.find(i => i.id === id); if(!item) return;
    document.getElementById('invEditIdInput').value = item.id;
    document.getElementById('invNameInput').value = item.name;
    document.getElementById('invCategorySelect').value = item.category;
    document.getElementById('invQuantityInput').value = item.quantity;
    document.getElementById('invUnitInput').value = item.unit || '';
    document.getElementById('invUnitPriceInput').value = item.unit_price || 0;
    document.getElementById('invNotesInput').value = item.notes || '';
    document.getElementById('inventoryModalTitle').innerHTML = '<i class="fa-solid fa-warehouse text-teal-600 mr-2"></i><span>Sửa Thông Tin Vật Tư</span>';
    openModal('inventoryModal');
}
async function handleSaveInventory(e) {
    e.preventDefault();
    if (db.currentRole === 'viewer') return showToast('Không có quyền chỉnh sửa kho!', 'error'); 
    const id = document.getElementById('invEditIdInput').value;
    const itemData = {
        name: document.getElementById('invNameInput').value, 
        category: document.getElementById('invCategorySelect').value, 
        quantity: Number(document.getElementById('invQuantityInput').value), 
        unit: document.getElementById('invUnitInput').value, 
        unit_price: Number(document.getElementById('invUnitPriceInput').value),
        notes: document.getElementById('invNotesInput').value
    };
    if(id) {
        const idx = db.inventory.findIndex(i => i.id === id);
        if(idx !== -1) db.inventory[idx] = { ...db.inventory[idx], ...itemData };
        if(supabaseClient) await supabaseClient.from('inventory').update(itemData).eq('id', id);
    } else {
        const newItem = { id:'inv-'+Date.now(), ...itemData };
        db.inventory.push(newItem); 
        if(supabaseClient) await supabaseClient.from('inventory').insert([newItem]);
    }
    saveLocalState(); closeModal('inventoryModal'); renderInventory(); renderDashboard(); 
    showToast('Lưu vật tư thành công!');
}
async function deleteInventoryItem(id) {
    if (db.currentRole === 'viewer') return showToast('Không có quyền xóa kho!', 'error');
    showConfirmModal('Xóa Vật Tư', 'Bạn có chắc chắn muốn xóa?', async () => {
        db.inventory=db.inventory.filter(i=>i.id!==id); 
        saveLocalState(); renderInventory(); renderDashboard(); 
        showToast('Đã xóa vật tư!');
        if(supabaseClient) await supabaseClient.from('inventory').delete().eq('id', id);
    });
}

            // --- CHỨC NĂNG BÁO CÁO DÒNG TIỀN (BẢN CẬP NHẬT) ---
function renderCashflow() {
    const yearSelect = document.getElementById('cashflowYearSelect');
    if(!yearSelect) return;
    
    // Lấy danh sách các năm an toàn bằng cách cắt chuỗi YYYY-MM-DD
    let years = new Set();
    (db.ledger || []).forEach(l => {
        if(l.date && l.date.includes('-')) {
            const y = l.date.split('-')[0];
            if(y && !isNaN(y)) years.add(Number(y));
        }
    });
    years.add(new Date().getFullYear()); // Đảm bảo luôn có năm hiện hành
    
    const sortedYears = Array.from(years).sort((a,b) => b - a); // Năm mới nhất lên đầu
    const currentSelected = yearSelect.value || new Date().getFullYear();
    
    yearSelect.innerHTML = sortedYears.map(y => `<option value="${y}" ${y == currentSelected ? 'selected' : ''}>Năm ${y}</option>`).join('');
    renderCashflowTable();
}

function renderCashflowTable() {
    const tbody = document.getElementById('cashflowTableBody');
    const tfoot = document.getElementById('cashflowTableFooter');
    const yearSelect = document.getElementById('cashflowYearSelect');
    if(!tbody || !yearSelect || !yearSelect.value) return;

    const year = parseInt(yearSelect.value);
    let totalRev = 0, totalExp = 0;
    let html = '';

    for(let m = 1; m <= 12; m++) {
        let mRev = 0, mExp = 0;
        
        // Quét dữ liệu Sổ Quỹ theo từng tháng
        (db.ledger || []).forEach(l => {
            if(l.date && l.date.includes('-')) {
                const parts = l.date.split('-'); // Cắt thành [YYYY, MM, DD]
                if (parts.length >= 2) {
                    const lYear = parseInt(parts[0]);
                    const lMonth = parseInt(parts[1]);
                    
                    if(lYear === year && lMonth === m) {
                        if(l.type === 'income') mRev += Number(l.amount || 0);
                        if(l.type === 'expense') mExp += Number(l.amount || 0);
                    }
                }
            }
        });
        
        const mProfit = mRev - mExp;
        totalRev += mRev; 
        totalExp += mExp;

        html += `
            <tr class="hover:bg-slate-50 border-b border-slate-100">
                <td class="p-4 text-center font-bold text-slate-700">Tháng ${m}</td>
                <td class="p-4 text-right text-emerald-600 font-medium">${mRev > 0 ? formatCurrency(mRev) : '-'}</td>
                <td class="p-4 text-right text-rose-600 font-medium">${mExp > 0 ? formatCurrency(mExp) : '-'}</td>
                <td class="p-4 text-right font-bold ${mProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}">${formatCurrency(mProfit)}</td>
            </tr>`;
    }

    tbody.innerHTML = html;
    tfoot.innerHTML = `
        <tr>
            <td class="p-4 text-center font-black">TỔNG KẾT NĂM ${year}</td>
            <td class="p-4 text-right font-black text-emerald-600">${formatCurrency(totalRev)}</td>
            <td class="p-4 text-right font-black text-rose-600">${formatCurrency(totalExp)}</td>
            <td class="p-4 text-right font-black ${totalRev - totalExp >= 0 ? 'text-emerald-700' : 'text-rose-700'}">${formatCurrency(totalRev - totalExp)}</td>
        </tr>`;
}
// ==========================================
// TÍNH NĂNG TRỢ LÝ AI GEMINI THÔNG MINH (CHATBOT CÓ CLOUD SIDEBAR)
// ==========================================
// Gắn URL Edge Function Supabase vào AI_PROXY_URL khi hoàn tất Giai đoạn 3 (rồi xóa _kMask đi để bảo mật tuyệt đối)
const AI_PROXY_URL = 'https://ujqkqopzztpmmahhncfv.supabase.co/functions/v1/gemini-farm-ai';
let geminiApiKey = '';
let aiChatHistory = []; // Lưu trữ lịch sử trò chuyện cục bộ cho phiên hiện tại
let isAiSidebarOpen = false;
let currentAiSessionId = 'session-' + Date.now(); // Biến mới để quản lý Phiên

function escapeHtmlText(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function toVNDateObj(isoStr) {
    const d = new Date(isoStr || Date.now());
    if (isNaN(d)) return getVNTime();
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    return new Date(utc + (3600000 * 7));
}

function getDateGroupLabel(isoStr) {
    const target = toVNDateObj(isoStr);
    const now = getVNTime();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    const diffDays = Math.round((startOfToday - startOfTarget) / 86400000);

    if (diffDays <= 0) return 'Hôm nay';
    if (diffDays === 1) return 'Hôm qua';
    if (diffDays <= 7) return '7 ngày qua';
    return `Tháng ${target.getMonth() + 1}/${target.getFullYear()}`;
}

function formatChatTimeShort(isoStr) {
    const d = toVNDateObj(isoStr);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    return `${hh}:${mm} • ${dd}/${mo}`;
}

function closeAIModal() {
    toggleAiHistorySidebar(false);
    closeModal('aiAssistantModal');
    document.body.style.overflow = '';
}

function toggleAiHistorySidebar(forceState) {
    const sidebar = document.getElementById('aiHistorySidebar');
    const backdrop = document.getElementById('aiSidebarBackdrop');
    isAiSidebarOpen = typeof forceState === 'boolean' ? forceState : !isAiSidebarOpen;
    if (isAiSidebarOpen) {
        sidebar?.classList.remove('-translate-x-full');
        backdrop?.classList.remove('hidden');
    } else {
        sidebar?.classList.add('-translate-x-full');
        backdrop?.classList.add('hidden');
    }
}

// KÉO LỊCH SỬ CHAT MỚI NHẤT TỪ SUPABASE (SẮP XẾP GIẢM DẦN THEO THỜI GIAN)
async function syncAiHistoryFromCloud(showNotice = false) {
    if (!supabaseClient) return;
    const icon = document.querySelector('#btnSyncAiHistory i');
    if (icon) icon.classList.add('fa-spin');

    try {
        const { data, error } = await supabaseClient
            .from('chat_sessions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(500);

        if (error) {
            console.error('Lỗi tải lịch sử chat từ Supabase:', error);
            if (showNotice) showToast('Lỗi tải lịch sử Cloud: ' + error.message, 'error');
            return;
        }

        if (data) {
            db.chat_sessions = data;
            saveLocalState();
            renderAiHistoryList();
            if (showNotice) showToast('Đã đồng bộ lịch sử trò chuyện!', 'success');
        }
    } finally {
        if (icon) icon.classList.remove('fa-spin');
    }
}

function startNewAiChat(showNotice = false) {
    currentAiSessionId = 'session-' + Date.now();
    aiChatHistory = [];
    const chatWindow = document.getElementById('aiChatWindow');
    while (chatWindow && chatWindow.children.length > 1) {
        chatWindow.removeChild(chatWindow.lastChild);
    }
    toggleAiHistorySidebar(false);
    renderAiHistoryList();
    if (window.innerWidth >= 768) {
        document.getElementById('aiChatInput')?.focus();
    }
    if (showNotice) showToast('Đã tạo cuộc trò chuyện mới!', 'info');
}

function loadAiChatSession(sessionId) {
    currentAiSessionId = sessionId;
    aiChatHistory = [];
    const chatWindow = document.getElementById('aiChatWindow');
    while (chatWindow && chatWindow.children.length > 1) {
        chatWindow.removeChild(chatWindow.lastChild);
    }

    const sessionMsgs = (db.chat_sessions || [])
        .filter(msg => msg.session_id === sessionId)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    if (sessionMsgs.length === 0) {
        showToast('Cuộc trò chuyện này chưa có nội dung!', 'info');
        return;
    }

    sessionMsgs.forEach(msg => {
        const role = msg.role === 'user' ? 'user' : 'model';
        aiChatHistory.push({ role: role, parts: [{ text: msg.content }] });
        appendMessageToChat(role, role === 'user' ? msg.content : parseAIMarkdown(msg.content));
    });

    toggleAiHistorySidebar(false);
    renderAiHistoryList();
    setTimeout(() => {
        if (chatWindow) chatWindow.scrollTop = chatWindow.scrollHeight;
    }, 60);
}

async function openAIModal() {
    if (db.currentRole === 'viewer') return showToast('Bạn không có quyền sử dụng Trợ lý AI!', 'error');
    openModal('aiAssistantModal');
    document.body.style.overflow = 'hidden';

    // Giữ nguyên cuộc trò chuyện đang mở dở, chỉ tạo mới nếu cửa sổ chat đang trống
    if (aiChatHistory.length === 0) {
        startNewAiChat(false);
    } else {
        renderAiHistoryList();
    }

    // Đồng bộ ngầm từ Cloud để luôn có tin nhắn mới nhất giữa điện thoại và máy tính
    syncAiHistoryFromCloud(false);

    setTimeout(() => {
        const tx = document.getElementById('aiChatInput');
        if (tx) {
            tx.style.height = 'auto';
            if (window.innerWidth >= 768) tx.focus();
        }
        const chatWindow = document.getElementById('aiChatWindow');
        if (chatWindow) chatWindow.scrollTop = chatWindow.scrollHeight;
    }, 120);
}

function renderAiHistoryList() {
    const listContainer = document.getElementById('aiHistoryList');
    const countEl = document.getElementById('aiHistoryCount');
    const searchInput = document.getElementById('aiHistorySearchInput');
    const clearBtn = document.getElementById('btnClearAiSearch');
    if (!listContainer) return;

    const keyword = (searchInput?.value || '').trim().toLowerCase();
    if (clearBtn) clearBtn.classList.toggle('hidden', !keyword);

    const cloudHistory = (db.chat_sessions || []).filter(m => m && m.session_id && m.content);

    // Nhóm tin nhắn theo session_id
    const sessionsMap = {};
    cloudHistory.forEach(msg => {
        const sid = msg.session_id;
        if (!sessionsMap[sid]) sessionsMap[sid] = [];
        sessionsMap[sid].push(msg);
    });

    // Chuẩn hóa danh sách phiên + lọc tìm kiếm
    let sessionList = Object.keys(sessionsMap).map(sid => {
        const msgs = sessionsMap[sid].slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        const firstUserMsg = msgs.find(m => m.role === 'user');
        const lastMsg = msgs[msgs.length - 1];
        const rawTitle = (firstUserMsg ? firstUserMsg.content : msgs[0].content).replace(/\s+/g, ' ').trim();
        const rawPreview = (lastMsg ? lastMsg.content : '').replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim();
        const searchableText = msgs.map(m => m.content).join(' ').toLowerCase();

        return {
            id: sid,
            title: rawTitle.substring(0, 48) + (rawTitle.length > 48 ? '...' : ''),
            preview: rawPreview.substring(0, 58) + (rawPreview.length > 58 ? '...' : ''),
            count: msgs.length,
            lastTime: lastMsg?.created_at || new Date().toISOString(),
            searchableText
        };
    });

    if (countEl) countEl.innerText = sessionList.length;

    if (keyword) {
        sessionList = sessionList.filter(s => s.searchableText.includes(keyword));
    }

    if (sessionList.length === 0) {
        listContainer.innerHTML = keyword
            ? `<div class="text-center py-8 px-3 text-xs text-slate-400"><i class="fa-solid fa-magnifying-glass text-lg mb-2 block opacity-40"></i>Không tìm thấy cuộc trò chuyện nào chứa "<strong>${escapeHtmlText(keyword)}</strong>".</div>`
            : `<div class="text-center py-8 px-3 text-xs text-slate-400"><i class="fa-regular fa-comments text-2xl mb-2 block opacity-40"></i>Chưa có lịch sử trò chuyện.<br>Hãy hỏi Trợ lý AI câu đầu tiên!</div>`;
        return;
    }

    // Sắp xếp phiên mới nhất lên đầu
    sessionList.sort((a, b) => new Date(b.lastTime) - new Date(a.lastTime));

    // Gom nhóm theo thời gian (Hôm nay / Hôm qua / 7 ngày qua / Tháng...)
    const groups = {};
    const groupOrder = [];
    sessionList.forEach(s => {
        const label = getDateGroupLabel(s.lastTime);
        if (!groups[label]) {
            groups[label] = [];
            groupOrder.push(label);
        }
        groups[label].push(s);
    });

    listContainer.innerHTML = groupOrder.map(label => {
        const itemsHtml = groups[label].map(s => {
            const isActive = currentAiSessionId === s.id;
            return `
                <div onclick="loadAiChatSession('${s.id}')" class="p-2.5 rounded-xl border transition cursor-pointer group flex items-start justify-between gap-2 ${isActive ? 'bg-purple-50 border-purple-400 shadow-sm' : 'bg-white border-slate-200/80 hover:border-purple-300 hover:bg-purple-50/40'}">
                    <div class="flex-1 min-w-0">
                        <div class="font-bold text-[12px] leading-snug truncate ${isActive ? 'text-purple-900' : 'text-slate-800'}">
                            ${escapeHtmlText(s.title)}
                        </div>
                        <div class="text-[10px] text-slate-500 truncate mt-0.5">
                            ${escapeHtmlText(s.preview)}
                        </div>
                        <div class="flex items-center space-x-2 text-[9px] text-slate-400 mt-1 font-medium">
                            <span><i class="fa-regular fa-clock mr-0.5"></i>${formatChatTimeShort(s.lastTime)}</span>
                            <span>•</span>
                            <span>${s.count} tin</span>
                        </div>
                    </div>
                    <button type="button" onclick="deleteAiSession(event, '${s.id}')" class="w-8 h-8 flex-shrink-0 flex items-center justify-center text-slate-400 hover:text-rose-600 active:bg-rose-100 hover:bg-rose-50 rounded-lg transition opacity-100 lg:opacity-0 lg:group-hover:opacity-100" title="Xóa cuộc trò chuyện">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </div>
            `;
        }).join('');

        return `
            <div class="space-y-1.5">
                <div class="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">${label}</div>
                ${itemsHtml}
            </div>
        `;
    }).join('');
}

async function saveAiMessageToCloud(role, content) {
    const newMsg = {
        session_id: currentAiSessionId,
        role: role,
        content: content,
        created_at: new Date().toISOString()
    };

    const tempId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'local-' + Date.now() + '-' + Math.random();
    db.chat_sessions = db.chat_sessions || [];
    db.chat_sessions.push({ id: tempId, ...newMsg });
    saveLocalState();
    renderAiHistoryList();

    if (supabaseClient) {
        const { error } = await supabaseClient.from('chat_sessions').insert([newMsg]);
        if (error) {
            console.error('Lỗi lưu tin nhắn lên Supabase:', error);
            showToast('Lưu tạm trên máy (lỗi đồng bộ Cloud: ' + error.message + ')', 'error');
        }
    }
}

function deleteAiSession(event, sessionId) {
    if (event) event.stopPropagation();

    const sessionMsgs = (db.chat_sessions || []).filter(m => m.session_id === sessionId);
    const firstUser = sessionMsgs.find(m => m.role === 'user') || sessionMsgs[0];
    const previewTitle = firstUser ? firstUser.content.replace(/\s+/g, ' ').trim().substring(0, 45) : 'Cuộc trò chuyện này';

    showConfirmModal('Xóa Cuộc Trò Chuyện', `Bạn có chắc muốn xóa vĩnh viễn:\n"${previewTitle}"?`, async () => {
        db.chat_sessions = (db.chat_sessions || []).filter(msg => msg.session_id !== sessionId);
        saveLocalState();

        if (currentAiSessionId === sessionId) {
            startNewAiChat(false);
        } else {
            renderAiHistoryList();
        }

        if (supabaseClient) {
            const { error } = await supabaseClient.from('chat_sessions').delete().eq('session_id', sessionId);
            if (error) {
                console.error('Lỗi xóa chat_sessions:', error);
                showToast('Lỗi xóa trên Cloud: ' + error.message, 'error');
                return;
            }
        }
        showToast('Đã xóa cuộc trò chuyện!');
    });
}

// Lấy dữ liệu Nông trại để cung cấp cho AI (ĐÃ VÁ LỖI BIẾN DỮ LIỆU LÔ)
function gatherFarmContext() {
    const pendingTasks = (db.tasks || []).filter(t => t.status === 'pending');
    const taskStr = pendingTasks.length > 0 ? pendingTasks.map(t => `- Tên việc: ${t.title} (Giao cho: ${db.users.find(u=>u.id===t.assignee_id)?.name||'AI'}, Hạn: ${formatDateStandard(t.date)})`).join('\n') : 'Không có công việc nào tồn đọng.';

    const lowStock = (db.inventory || []).filter(i => Number(i.quantity) < 15);
    const stockStr = lowStock.length > 0 ? lowStock.map(i => `- ${i.name}: Còn ${i.quantity} ${i.unit||''}`).join('\n') : 'Kho vật tư đang đầy đủ.';

    const sickBatches = (db.batches || []).filter(b => b.status !== 'harvested' && b.health_status !== 'good');
    const sickStr = sickBatches.length > 0 ? sickBatches.map(b => `- Mã lô [${b.code}]: Tình trạng ${b.health_status === 'warning' ? 'Cảnh báo/Theo dõi' : 'Bệnh nguy hiểm'}`).join('\n') : '100% khỏe mạnh.';

    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    let monthRev = 0, monthExp = 0;
    (db.ledger || []).forEach(l => {
        if(l.date) {
            const d = new Date(l.date);
            if(d.getFullYear() === currentYear && (d.getMonth() + 1) === currentMonth) {
                if(l.type === 'income') monthRev += Number(l.amount);
                if(l.type === 'expense') monthExp += Number(l.amount);
            }
        }
    });

    // SỬA LỖI ĐỌC LÔ Ở ĐÂY: Dùng đúng thuộc tính domain thay vì type, initial_quantity thay vì quantity
    const activeBatches = (db.batches || []).filter(b => b.status !== 'harvested');
    
    const crops = activeBatches.filter(b => b.domain === 'crop').map(b => {
        const cat = db.categories.find(c => c.id === (b.category_id || b.categoryId)) || { name: 'Chưa rõ giống' };
        return `- Lô [${b.code}]: Trồng ${cat.name} (${b.initial_quantity} cây). Sức khỏe: ${b.health_status}. Bắt đầu: ${formatDateStandard(b.start_date)}`;
    }).join('\n');

    const livestocks = activeBatches.filter(b => b.domain === 'livestock').map(b => {
        const cat = db.categories.find(c => c.id === (b.category_id || b.categoryId)) || { name: 'Chưa rõ giống' };
        return `- Chuồng [${b.code}]: Nuôi ${cat.name} (${b.initial_quantity} con). Sức khỏe: ${b.health_status}. Bắt đầu: ${formatDateStandard(b.start_date)}`;
    }).join('\n');

    const aquas = activeBatches.filter(b => b.domain === 'aquaculture').map(b => {
        const cat = db.categories.find(c => c.id === (b.category_id || b.categoryId)) || { name: 'Chưa rõ giống' };
        return `- Ao/Bể [${b.code}]: Nuôi ${cat.name} (${b.initial_quantity} con). Sức khỏe: ${b.health_status}. Bắt đầu: ${formatDateStandard(b.start_date)}`;
    }).join('\n');
    
    let batchListStr = "";
    if (crops) batchListStr += `\n* TRỒNG TRỌT:\n${crops}`;
    if (livestocks) batchListStr += `\n* CHĂN NUÔI:\n${livestocks}`;
    if (aquas) batchListStr += `\n* THỦY SẢN:\n${aquas}`;
    if (!batchListStr) batchListStr = "Hiện tại trang trại chưa có Lô/Chuồng nào đang hoạt động.";

    return `DỮ LIỆU NÔNG TRẠI THỰC TẾ HÔM NAY (${getReportTimeString()}):
1. Công Việc Đang Chờ: \n${taskStr}
2. Cảnh Báo Vật Tư (Sắp hết): \n${stockStr}
3. Cảnh Báo Dịch Bệnh: \n${sickStr}
4. Sổ Quỹ Tháng Này: Thu: ${formatNumber(monthRev)} VNĐ, Chi: ${formatNumber(monthExp)} VNĐ.
5. DANH SÁCH CÁC LÔ/CHUỒNG ĐANG CANH TÁC THỰC TẾ:${batchListStr}`;
}

function parseAIMarkdown(text) {
    let html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/### (.*?)\n/g, '<h3><i class="fa-solid fa-angles-right text-purple-400 mr-2 text-sm"></i>$1</h3>')
        .replace(/## (.*?)\n/g, '<h3 class="text-base text-purple-700">$1</h3>')
        .replace(/\n- (.*?)(?=\n|$)/g, '<li class="ml-4 mb-1"><i class="fa-solid fa-caret-right text-[10px] text-purple-400 mr-1.5"></i>$1</li>')
        .replace(/(<li.*?>.*?<\/li>)/s, '<ul class="my-2">$1</ul>')
        .replace(/\n/g, '<br>');
    return `<div class="ai-markdown">${html}</div>`;
}

function sendQuickPrompt(prompt) {
    document.getElementById('aiChatInput').value = prompt;
    handleSendChatMessage(new Event('submit'));
}

// Xử lý gửi tin nhắn Chat
async function handleSendChatMessage(e) {
    if (e) e.preventDefault();
    
    if (!AI_PROXY_URL && !geminiApiKey) {
        return showToast('Vui lòng gắn API Key vào Code trước khi sử dụng!', 'error');
    }

    const inputEl = document.getElementById('aiChatInput');
    const btnSend = document.getElementById('btnSendAiChat');
    const messageText = inputEl.value.trim();

    if (!messageText) return;

    // Hiển thị và lưu tin nhắn của User
    appendMessageToChat('user', messageText);
    aiChatHistory.push({ role: 'user', parts: [{ text: messageText }] });
    saveAiMessageToCloud('user', messageText); // <-- ĐỒNG BỘ LÊN CLOUD
    
    inputEl.value = '';
    inputEl.style.height = 'auto'; 
    
    btnSend.disabled = true;
    btnSend.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
    const loadingMsgId = appendMessageToChat('model', '<span class="flex items-center space-x-2 text-purple-500 font-bold"><i class="fa-solid fa-ellipsis fa-bounce"></i> <span>Trợ lý đang phân tích dữ liệu...</span></span>');

    const farmContext = gatherFarmContext(); 
    const systemPrompt = `Bạn là Trợ lý AI Vận hành cấp cao tại Ông Đức Farm. Giọng điệu chuyên nghiệp, thân thiện, ngắn gọn, xưng hô là "Tôi" và gọi người dùng là "Sếp" hoặc "Bạn". Hãy đọc DỮ LIỆU NÔNG TRẠI THỰC TẾ dưới đây làm bối cảnh để trả lời câu hỏi của người dùng. Nếu họ hỏi báo cáo chung, hãy tổng hợp số liệu đó. Nếu họ hỏi ngoài lề (không liên quan nông nghiệp), khéo léo nhắc họ quay lại công việc. \n\n${farmContext}`;

    const payload = {
        systemInstruction: {
            parts: [{ text: systemPrompt + '\nLưu ý: Trả lời ngắn gọn, gạch đầu dòng súc tích, tối đa 500 từ.' }]
        },
        contents: aiChatHistory.slice(-8),
        generationConfig: {
            maxOutputTokens: 2048,
            temperature: 0.7
        }
    };

    try {
        let response;
        if (AI_PROXY_URL) {
            let { data: { session } } = await supabaseClient.auth.getSession();
            if (!session?.access_token) {
                const refreshed = await supabaseClient.auth.refreshSession();
                session = refreshed.data?.session;
            }
            const callProxy = (token) => fetch(AI_PROXY_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_KEY,
                    'Authorization': token ? `Bearer ${token}` : ''
                },
                body: JSON.stringify(payload)
            });

            response = await callProxy(session?.access_token);
            // Tự động làm mới phiên 1 lần nếu token cũ vừa hết hạn (401)
            if (response.status === 401) {
                const refreshed = await supabaseClient.auth.refreshSession();
                if (refreshed.data?.session?.access_token) {
                    response = await callProxy(refreshed.data.session.access_token);
                }
            }
        } else {
            response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': geminiApiKey
                },
                body: JSON.stringify(payload)
            });
        }

        const rawText = await response.text();
        let data = {};
        try { data = JSON.parse(rawText); } catch (_) {}

        if (!response.ok) {
            const realErr = data?.error?.message || data?.message || data?.msg || rawText.slice(0, 180) || `HTTP ${response.status}`;
            throw new Error(`[${response.status}] ${realErr}`);
        }

        const aiResponseText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!aiResponseText) throw new Error('AI không trả về nội dung văn bản.');
        
        // Hiển thị và lưu câu trả lời của AI
        aiChatHistory.push({ role: 'model', parts: [{ text: aiResponseText }] });
        saveAiMessageToCloud('model', aiResponseText); // <-- ĐỒNG BỘ LÊN CLOUD

        updateMessageInChat(loadingMsgId, parseAIMarkdown(aiResponseText));

    } catch (error) {
        console.error("Lỗi Chat AI:", error);
        const errorHtml = `<div class="bg-rose-50 text-rose-700 p-3 rounded-xl text-xs"><i class="fa-solid fa-triangle-exclamation mr-1"></i> Lỗi kết nối Google AI: ${error.message}</div>`;
        updateMessageInChat(loadingMsgId, errorHtml);
        aiChatHistory.pop();
    } finally {
        btnSend.disabled = false;
        btnSend.innerHTML = '<i class="fa-solid fa-paper-plane"></i>';
        inputEl.focus();
    }
}

// Vẽ bong bóng chat lên giao diện
function appendMessageToChat(role, htmlContent) {
    const chatWindow = document.getElementById('aiChatWindow');
    const msgId = 'msg-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const isUser = role === 'user';

    const userAvatar = '<div class="hidden sm:flex w-8 h-8 rounded-full bg-slate-200 items-center justify-center text-slate-500 flex-shrink-0 border border-slate-300 shadow-sm"><i class="fa-solid fa-user text-xs"></i></div>';
    const aiAvatar = '<div class="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white flex-shrink-0 shadow-sm mt-0.5"><i class="fa-solid fa-robot text-[11px] sm:text-xs"></i></div>';

    const userBubble = 'bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 sm:p-3.5 shadow-sm text-[13px] sm:text-sm whitespace-pre-wrap break-words text-left';
    const aiBubble = 'bg-white border border-purple-100 text-slate-700 rounded-2xl rounded-tl-sm px-3.5 py-3 sm:p-4 shadow-sm text-[13px] sm:text-sm ai-markdown min-w-0';

    const content = isUser ? escapeHtmlText(String(htmlContent).trim()) : htmlContent;

    const messageHtml = `
        <div id="${msgId}" class="flex gap-2 sm:gap-3 ${isUser ? 'w-fit max-w-[85%] sm:max-w-[75%] ml-auto flex-row-reverse items-end' : 'max-w-full sm:max-w-[85%] items-start'}">
            ${isUser ? userAvatar : aiAvatar}
            <div class="${isUser ? userBubble : aiBubble}">${content}</div>
        </div>
    `;

    chatWindow.insertAdjacentHTML('beforeend', messageHtml);
    chatWindow.scrollTop = chatWindow.scrollHeight;
    return msgId;
}

function updateMessageInChat(msgId, htmlContent) {
    const msgEl = document.getElementById(msgId);
    if (msgEl) {
        const bubble = msgEl.querySelector('div:nth-child(2)');
        bubble.innerHTML = htmlContent;
        const chatWindow = document.getElementById('aiChatWindow');
        chatWindow.scrollTop = chatWindow.scrollHeight;
    }
}

document.addEventListener('input', function (e) {
    if(e.target.id === 'aiChatInput') {
        e.target.style.height = 'auto';
        e.target.style.height = (e.target.scrollHeight) + 'px';
    }
}, false);

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootFarmApp);
} else {
    bootFarmApp();
}
