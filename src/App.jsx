import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInAnonymously
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  query,
  orderBy,
  updateDoc
} from 'firebase/firestore';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  Copy,
  Eye,
  Mic,
  MicOff,
  Sparkles,
  Calendar,
  ShoppingCart,
  CheckSquare,
  Plus,
  Trash2,
  LogOut,
  X,
  User,
  Download,
  Share2,
  Utensils,
  Brain,
  Info,
  Loader2,
  Wand2,
  Edit3,
  Check,
  HelpCircle,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';

// Cấu hình Firebase thực tế của bạn
const firebaseConfig = {
  apiKey: "AIzaSyAACQeQKs6NsMcxbLh5_OE96Sx_itFunC8",
  authDomain: "application-c6dd0.firebaseapp.com",
  projectId: "application-c6dd0",
  storageBucket: "application-c6dd0.firebasestorage.app",
  messagingSenderId: "377644422122",
  appId: "1:377644422122:web:62d37d9c72a3486cfc9893",
  measurementId: "G-QB1B7F31HJ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// Dữ liệu mẫu mặc định cho AllergyCard
const DEFAULT_ALLERGY_DATA = {
  fullName: 'Người dùng AllergyCard',
  severity: 'Cao', // 'Thấp' | 'Trung bình' | 'Cao'
  note: 'Cảm ơn mọi người đã quan tâm khi gọi món chung nhé! Nhờ nhà bếp lưu ý giúp mình phần dị ứng ạ.',
  strict: [
    {
      id: 's1',
      name: 'Hải sản (Tôm, cua, mực, sò)',
      misunderstood: 'Nước mắm, mắm tôm, tôm khô, bột canh hải sản, dầu hào.'
    },
    {
      id: 's2',
      name: 'Đậu phộng (Lạc)',
      misunderstood: 'Dầu lạc chiên xào, sốt tương chấm gỏi cuốn, kẹo/bánh có vụn hạt.'
    }
  ],
  limit: [
    { id: 'l1', name: 'Cay nóng (ớt hiểm, sa tế nhiều)' },
    { id: 'l2', name: 'Hành sống (nhưng vẫn ăn được nước dùng nấu hành)' }
  ],
  safe: [
    { id: 'a1', name: 'Thịt gà, thịt bò, thịt heo nướng/hấp' },
    { id: 'a2', name: 'Nước tương (xì dầu), muối tiêu chanh' },
    { id: 'a3', name: 'Các loại rau củ luộc/xào dầu thực vật' }
  ]
};

const EXAMPLE_PROMPTS = [
  {
    label: 'Họp nhóm & đi chợ',
    text: 'Chiều nay 5h đi họp nhóm ở thư viện nhớ mua thêm 2 ký gạo, 1 vỉ trứng với rau cải, tối về làm xong bài tập văn với trả tiền mạng'
  },
  {
    label: 'Lịch khám & mua đồ',
    text: 'Sáng mai 9h đi khám răng ở nha khoa, tiện đường ghé siêu thị mua sữa tươi, bánh mì với táo, chiều nhớ gửi báo cáo cho sếp'
  },
  {
    label: 'Chuẩn bị cuối tuần',
    text: 'Tối thứ 7 đi ăn lẩu với bạn cũ lúc 7h, nhớ mua thêm chai nước ngọt và khăn giấy, chủ nhật dọn phòng và giặt đồ'
  }
];

// Bộ phân tích từ khóa thông minh tiếng Việt (chạy offline 100% dự phòng khi không có API key)
function parseBrainDumpOffline(text) {
  const todos = [];
  const events = [];
  const shopping = [];

  const normalized = text
    .replace(/\b(nhớ|và|với|rồi|xong|đồng thời|cũng)\b/gi, ',')
    .replace(/[;\n.]/g, ',');
  const clauses = normalized
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 2);

  const timeRegex = /(\d{1,2}\s?(h|giờ|:)\s?\d{0,2}|sáng|trưa|chiều|tối|đêm|mai|ngày mai|hôm nay|tuần sau|thứ\s?\d|chủ nhật|cuối tuần)/i;
  const shopRegex = /(mua|sắm|chợ|siêu thị|ký|kg|gam|g\b|lít|ml|chai|gói|vỉ|hộp|túi|bó|quả|trái|thịt|cá|trứng|gạo|rau|cải|sữa|bánh|táo|đường|muối|mắm|nước ngọt|khăn giấy)/i;
  const eventRegex = /(họp|gặp|hẹn|khám|tiệc|sinh nhật|phỏng vấn|lớp|học|bay|tàu|đi chơi|cà phê|ăn trưa|ăn tối|ăn lẩu|sự kiện|lịch)/i;

  clauses.forEach((clause) => {
    const cleanClause = clause.replace(/^(cần|phải|đi)\s+/i, '').trim();
    if (!cleanClause) return;

    if (shopRegex.test(clause)) {
      shopping.push(clause.replace(/^(mua thêm|mua|đi chợ mua|tiện đường ghé siêu thị mua|lấy)\s+/i, '').trim());
    } else if (eventRegex.test(clause) || (timeRegex.test(clause) && /đi|gặp|họp|hẹn|lúc|vào/i.test(clause))) {
      const timeMatch = clause.match(timeRegex);
      events.push({
        title: clause.charAt(0).toUpperCase() + clause.slice(1),
        time: timeMatch ? timeMatch[0] : 'Chưa rõ thời gian'
      });
    } else {
      todos.push(cleanClause.charAt(0).toUpperCase() + cleanClause.slice(1));
    }
  });

  if (todos.length === 0 && events.length === 0 && shopping.length === 0 && text.trim()) {
    todos.push(text.trim());
  }

  return { todos, events, shopping };
}

export default function App() {
  // Auth state
  const [user, setUser] = useState(null);
  const [isLocalMode, setIsLocalMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginError, setLoginError] = useState('');

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState('allergy'); // 'allergy' | 'braindump'
  const [toast, setToast] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isEditingCard, setIsEditingCard] = useState(false);

  // AllergyCard state
  const [allergyData, setAllergyData] = useState(DEFAULT_ALLERGY_DATA);
  const [newStrictName, setNewStrictName] = useState('');
  const [newStrictMisunderstood, setNewStrictMisunderstood] = useState('');
  const [newLimitName, setNewLimitName] = useState('');
  const [newSafeName, setNewSafeName] = useState('');

  // Brain Dump state
  const [brainItems, setBrainItems] = useState([]);
  const [brainInput, setBrainInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [newTodoText, setNewTodoText] = useState('');
  const [newShopText, setNewShopText] = useState('');

  const recognitionRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const editSectionRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // 1. Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser?.displayName && allergyData.fullName === DEFAULT_ALLERGY_DATA.fullName) {
        setAllergyData((prev) => ({ ...prev, fullName: currentUser.displayName }));
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Firestore real-time sync
  useEffect(() => {
    if (!user || isLocalMode) return;

    const profileRef = doc(db, 'users', user.uid, 'allergyCard', 'profile');

    const loadProfile = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          setAllergyData({ ...DEFAULT_ALLERGY_DATA, ...snap.data() });
        } else {
          const initialData = {
            ...DEFAULT_ALLERGY_DATA,
            fullName: user.displayName || DEFAULT_ALLERGY_DATA.fullName
          };
          await setDoc(profileRef, initialData);
          setAllergyData(initialData);
        }
      } catch (err) {
        console.debug('Load profile error:', err);
      }
    };
    loadProfile();

    const unsubProfile = onSnapshot(
      profileRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setAllergyData((prev) => ({ ...prev, ...snapshot.data() }));
        }
      },
      (err) => console.debug('Firestore profile listen error:', err)
    );

    const itemsCol = collection(db, 'users', user.uid, 'brainDumpItems');
    const q = query(itemsCol, orderBy('createdAt', 'desc'));

    const unsubBrain = onSnapshot(
      q,
      (snapshot) => {
        const loaded = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        }));
        setBrainItems(loaded);
      },
      (err) => console.debug('Firestore brain items listen error:', err)
    );

    return () => {
      unsubProfile();
      unsubBrain();
    };
  }, [user, isLocalMode]);

  const persistAllergyData = (updated) => {
    setAllergyData(updated);
    if (!user || isLocalMode) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const profileRef = doc(db, 'users', user.uid, 'allergyCard', 'profile');
        await setDoc(profileRef, updated);
      } catch (err) {
        console.debug('Save allergy error:', err);
        showToast('Chưa lưu được lên đám mây. Đang giữ trên thiết bị.', 'error');
      }
    }, 500);
  };

  const addBrainItem = async (item) => {
    const newItem = {
      ...item,
      done: false,
      createdAt: Date.now()
    };

    if (!user || isLocalMode) {
      setBrainItems((prev) => [{ id: `local-${Date.now()}-${Math.random()}`, ...newItem }, ...prev]);
      return;
    }

    try {
      await addDoc(collection(db, 'users', user.uid, 'brainDumpItems'), newItem);
    } catch (err) {
      console.debug('Add brain item error:', err);
      setBrainItems((prev) => [{ id: `local-${Date.now()}`, ...newItem }, ...prev]);
    }
  };

  const toggleBrainItemDone = async (item) => {
    if (!user || isLocalMode) {
      setBrainItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i))
      );
      return;
    }
    try {
      const ref = doc(db, 'users', user.uid, 'brainDumpItems', item.id);
      await updateDoc(ref, { done: !item.done });
    } catch (err) {
      console.debug('Toggle done error:', err);
    }
  };

  const removeBrainItem = async (id) => {
    if (!user || isLocalMode) {
      setBrainItems((prev) => prev.filter((i) => i.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'brainDumpItems', id));
    } catch (err) {
      console.debug('Delete brain item error:', err);
    }
  };

  // Đăng nhập Google
  const handleGoogleSignIn = async () => {
    setLoginError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setIsLocalMode(false);
      showToast('Đăng nhập Google thành công!');
    } catch (err) {
      console.debug('Google sign in error:', err);
      if (err.code === 'auth/unauthorized-domain') {
        setLoginError(
          'Tên miền hiện tại chưa được cấp phép trong Firebase Console (Authorized domains). Bạn có thể bấm "Dùng thử ngay (Khách)" bên dưới để trải nghiệm mượt mà ngay lập tức!'
        );
      } else if (err.code === 'auth/popup-blocked' || err.code === 'auth/popup-closed-by-user') {
        setLoginError(
          'Cửa sổ đăng nhập Google bị trình duyệt chặn hoặc đã đóng sớm. Vui lòng cho phép popup hoặc bấm "Dùng thử ngay (Khách)".'
        );
      } else {
        setLoginError(
          'Không thể mở popup Google trong môi trường Preview này. Bạn có thể bấm "Dùng thử ngay (Khách)" bên dưới.'
        );
      }
    }
  };

  const handleGuestSignIn = async () => {
    setLoginError('');
    try {
      await signInAnonymously(auth);
      setIsLocalMode(false);
      showToast('Đã vào chế độ Khách & đồng bộ đám mây!');
    } catch (err) {
      console.debug('Anonymous auth skipped, using local mode:', err);
      setIsLocalMode(true);
      setUser({
        uid: 'local-guest',
        displayName: 'Khách dùng thử',
        email: 'Lưu tạm trên trình duyệt',
        photoURL: null,
        isAnonymous: true
      });
      showToast('Đang chạy ở chế độ dùng thử trên trình duyệt!');
    }
  };

  const handleSignOut = async () => {
    try {
      if (!isLocalMode) {
        await signOut(auth);
      }
      setUser(null);
      setIsLocalMode(false);
      setBrainItems([]);
      showToast('Đã đăng xuất thành công');
    } catch (err) {
      console.debug('Sign out err:', err);
    }
  };

  // AllergyCard CRUD
  const addStrictItem = () => {
    if (!newStrictName.trim()) return;
    persistAllergyData({
      ...allergyData,
      strict: [
        ...allergyData.strict,
        {
          id: Date.now().toString(),
          name: newStrictName.trim(),
          misunderstood: newStrictMisunderstood.trim() || 'Chưa có ghi chú thêm'
        }
      ]
    });
    setNewStrictName('');
    setNewStrictMisunderstood('');
    showToast('Đã thêm món không được ăn');
  };

  const removeStrictItem = (id) => {
    persistAllergyData({
      ...allergyData,
      strict: allergyData.strict.filter((item) => item.id !== id)
    });
  };

  const addLimitItem = () => {
    if (!newLimitName.trim()) return;
    persistAllergyData({
      ...allergyData,
      limit: [...allergyData.limit, { id: Date.now().toString(), name: newLimitName.trim() }]
    });
    setNewLimitName('');
    showToast('Đã thêm món cần hạn chế');
  };

  const removeLimitItem = (id) => {
    persistAllergyData({
      ...allergyData,
      limit: allergyData.limit.filter((item) => item.id !== id)
    });
  };

  const addSafeItem = () => {
    if (!newSafeName.trim()) return;
    persistAllergyData({
      ...allergyData,
      safe: [...allergyData.safe, { id: Date.now().toString(), name: newSafeName.trim() }]
    });
    setNewSafeName('');
    showToast('Đã thêm món an toàn');
  };

  const removeSafeItem = (id) => {
    persistAllergyData({
      ...allergyData,
      safe: allergyData.safe.filter((item) => item.id !== id)
    });
  };

  const generateShareText = () => {
    const strictLines = allergyData.strict
      .map((i) => `  • ${i.name} (Hay bị hiểu nhầm: ${i.misunderstood})`)
      .join('\n');
    const limitLines = allergyData.limit.map((i) => `  • ${i.name}`).join('\n');
    const safeLines = allergyData.safe.map((i) => `  • ${i.name}`).join('\n');

    return `🍽️ HỒ SƠ ĂN UỐNG CỦA ${allergyData.fullName.toUpperCase()} (Mức độ dị ứng: ${
      allergyData.severity || 'Cao'
    }) 🍽️\n\n⛔ TUYỆT ĐỐI KHÔNG ĂN:\n${strictLines || '  (Không có)'}\n\n⚠️ CẦN HẠN CHẾ:\n${
      limitLines || '  (Không có)'
    }\n\n✅ MÓN ĂN ĐƯỢC / ƯU TIÊN:\n${safeLines || '  (Không có)'}\n\n💬 Lời nhắn: ${
      allergyData.note
    }`;
  };

  const handleCopyShareText = () => {
    const text = generateShareText();
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      showToast('Đã sao chép! Dán gửi nhóm Zalo/Messenger ngay nhé');
    } catch (e) {
      showToast('Không thể sao chép tự động', 'error');
    }
    document.body.removeChild(textArea);
  };

  const getQrCodeUrl = () => {
    const compactData = `ALLERGY CARD - ${allergyData.fullName}\nMUC DO: ${
      allergyData.severity || 'Cao'
    }\nKHONG AN: ${allergyData.strict
      .map((s) => `${s.name} [${s.misunderstood}]`)
      .join('; ')}\nHAN CHE: ${allergyData.limit.map((l) => l.name).join(', ')}\nAN DUOC: ${allergyData.safe
      .map((a) => a.name)
      .join(', ')}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(
      compactData
    )}`;
  };

  const scrollToEdit = () => {
    setIsEditingCard(true);
    setTimeout(() => {
      editSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Brain Dump Voice & AI
  const toggleListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Trình duyệt không hỗ trợ micro. Hãy gõ văn bản vào ô bên dưới!', 'error');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'vi-VN';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + ' ';
          }
        }
        if (finalTranscript) {
          setBrainInput((prev) => (prev + ' ' + finalTranscript).trim());
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        showToast('Không thể thu âm. Vui lòng kiểm tra quyền Micro!', 'error');
      };
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setIsListening(false);
      showToast('Lỗi khởi động Micro', 'error');
    }
  };

  const handleAnalyzeBrainDump = async () => {
    if (!brainInput.trim()) {
      showToast('Vui lòng nói hoặc nhập nội dung trước khi phân tích', 'error');
      return;
    }
    setIsAnalyzing(true);

    const apiKey = '';
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

    const prompt = `Phân tích câu nói tiếng Việt sau và tách thành 3 nhóm JSON:
- todos: danh sách việc cần làm (mảng chuỗi)
- events: danh sách lịch hẹn/sự kiện (mảng object {title, time})
- shopping: danh sách đồ cần mua khi đi chợ (mảng chuỗi)

Câu nói: "${brainInput}"`;

    let resultJson = null;

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                todos: { type: 'ARRAY', items: { type: 'STRING' } },
                events: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      title: { type: 'STRING' },
                      time: { type: 'STRING' }
                    }
                  }
                },
                shopping: { type: 'ARRAY', items: { type: 'STRING' } }
              }
            }
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          resultJson = JSON.parse(text);
        }
      }
    } catch (err) {
      console.debug('Gemini API unavailable, switching to offline parser:', err);
    }

    let usedOffline = false;
    if (!resultJson) {
      resultJson = parseBrainDumpOffline(brainInput);
      usedOffline = true;
    }

    for (const t of resultJson.todos || []) {
      await addBrainItem({ category: 'todo', text: t });
    }
    for (const e of resultJson.events || []) {
      await addBrainItem({
        category: 'event',
        text: e.title || 'Sự kiện mới',
        time: e.time || 'Chưa rõ thời gian'
      });
    }
    for (const s of resultJson.shopping || []) {
      await addBrainItem({ category: 'shopping', text: s });
    }

    setBrainInput('');
    setIsAnalyzing(false);
    showToast(
      usedOffline
        ? 'Đã tách việc thông minh (chế độ offline)!'
        : 'Gemini AI đã phân tích & tách việc thành công!'
    );
  };

  const downloadICS = (eventItem) => {
    const now = new Date();
    const start = new Date(now.getTime() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const formatICSDate = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AllergyCard BrainDump//VN',
      'BEGIN:VEVENT',
      `SUMMARY:${eventItem.text}`,
      `DESCRIPTION:Thời gian ghi nhận: ${eventItem.time || ''}`,
      `DTSTART:${formatICSDate(start)}`,
      `DTEND:${formatICSDate(end)}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${eventItem.text.replace(/\s+/g, '_')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Đã tải file lịch (.ics)!');
  };

  const todosList = brainItems.filter((i) => i.category === 'todo');
  const eventsList = brainItems.filter((i) => i.category === 'event');
  const shoppingList = brainItems.filter((i) => i.category === 'shopping');

  // Nền Ambient Gradient Blobs tinh tế dùng chung
  const AmbientBackground = () => (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-[#F8FAFC]">
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-200/40 blur-3xl" />
      <div className="absolute top-1/4 -right-24 w-[28rem] h-[28rem] rounded-full bg-indigo-200/35 blur-3xl" />
      <div className="absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-amber-100/50 blur-3xl" />
    </div>
  );

  // ---- MÀN HÌNH CHỜ AUTH ----
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <AmbientBackground />
        <div className="flex flex-col items-center gap-4 bg-white/70 backdrop-blur-xl p-8 rounded-3xl border border-white/60 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-indigo-600 flex items-center justify-center shadow-lg">
            <Loader2 className="w-6 h-6 text-white animate-spin" />
          </div>
          <p className="text-slate-700 font-semibold text-sm">Đang kết nối hệ thống...</p>
        </div>
      </div>
    );
  }

  // ---- MÀN HÌNH ĐĂNG NHẬP ----
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 relative">
        <AmbientBackground />
        <div className="max-w-md w-full bg-white/75 backdrop-blur-2xl rounded-3xl shadow-[0_20px_60px_-15px_rgba(15,23,42,0.12)] border border-white/80 p-8 text-center">
          <div className="flex justify-center items-center gap-3 mb-7">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 rotate-[-4deg]">
              <Utensils className="w-7 h-7" />
            </div>
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 rotate-[4deg]">
              <Brain className="w-7 h-7" />
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50/90 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Trợ lý sức khỏe & năng suất 2 trong 1
          </span>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 mb-2">
            AllergyCard & Xả Não AI
          </h1>
          <p className="text-slate-600 text-sm mb-7 leading-relaxed">
            Tạo <strong>Thẻ QR dị ứng 1 chạm</strong> cực đẹp khi ăn nhóm và biến mọi câu nói lộn xộn thành việc cần làm, lịch hẹn, danh sách đi chợ.
          </p>

          {loginError && (
            <div className="mb-5 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-900 text-xs text-left leading-relaxed shadow-sm">
              <p className="font-bold mb-1 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                Thông báo đăng nhập Google
              </p>
              {loginError}
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-2xl font-semibold text-slate-800 flex items-center justify-center gap-3 transition-all shadow-sm hover:shadow-md mb-3 cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Đăng nhập với Google
          </button>

          <button
            onClick={handleGuestSignIn}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/20 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Dùng thử ngay (Khách)
          </button>

          <p className="text-[11px] text-slate-400 mt-6 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Firebase: <strong className="text-slate-500">application-c6dd0</strong>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-900 pb-28 md:pb-14 relative">
      <AmbientBackground />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-5 py-3.5 rounded-2xl shadow-xl backdrop-blur-xl border flex items-center gap-2.5 text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-600/95 border-rose-500 text-white'
              : 'bg-slate-900/95 border-slate-700 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          {toast.message}
        </div>
      )}

      {/* Header gọn gàng */}
      <header className="sticky top-0 z-30 bg-white/70 backdrop-blur-xl border-b border-white/60 shadow-[0_4px_24px_-8px_rgba(15,23,42,0.06)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/15">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <h1 className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900">
                AllergyCard & Xả Não
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    user.isAnonymous || isLocalMode ? 'bg-amber-400' : 'bg-emerald-500'
                  }`}
                />
                <span className="text-[11px] font-medium text-slate-500">
                  {user.isAnonymous || isLocalMode
                    ? 'Chế độ Khách'
                    : 'Đã đăng nhập Google'}
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Floating Pill Tabs */}
          <nav className="hidden md:flex items-center bg-slate-200/60 backdrop-blur-md p-1 rounded-full border border-white/70 shadow-inner">
            <button
              onClick={() => setActiveTab('allergy')}
              className={`px-5 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition-all duration-200 cursor-pointer ${
                activeTab === 'allergy'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <QrCode className="w-4 h-4" />
              Thẻ Dị Ứng QR
            </button>
            <button
              onClick={() => setActiveTab('braindump')}
              className={`px-5 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition-all duration-200 cursor-pointer ${
                activeTab === 'braindump'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Brain className="w-4 h-4" />
              Xả Não AI
            </button>
          </nav>

          {/* User Info & Logout */}
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/70 border border-white/80 shadow-sm">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Avatar"
                  className="w-7 h-7 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
              )}
              <span className="text-xs font-bold text-slate-700 max-w-[120px] truncate">
                {user.displayName || 'Khách'}
              </span>
            </div>
            <button
              onClick={handleSignOut}
              title="Đăng xuất"
              className="p-2.5 rounded-full bg-white/70 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-white/80 shadow-sm transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {activeTab === 'allergy' ? (
          /* ================= TAB 1: THẺ DỊ ỨNG 1 CHẠM (ALLERGYCARD) ================= */
          <div className="space-y-6">
            {/* Top Bento: Thẻ Membership Cao Cấp + Mã QR */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Thẻ Căn Cước / Membership Card */}
              <div className="lg:col-span-7 rounded-3xl overflow-hidden shadow-[0_20px_50px_-15px_rgba(15,23,42,0.18)] bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white p-6 sm:p-8 flex flex-col justify-between relative">
                <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-400/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-56 h-56 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

                <div className="relative flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 rounded-full">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Hồ sơ ăn uống 1 chạm
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-3">
                      {allergyData.fullName}
                    </h2>
                  </div>

                  {/* Nhãn mức độ dị ứng nổi bật */}
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Mức độ dị ứng
                    </span>
                    <span
                      className={`mt-1 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm border ${
                        allergyData.severity === 'Cao'
                          ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                          : allergyData.severity === 'Trung bình'
                          ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                          : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      }`}
                    >
                      ● {allergyData.severity || 'Cao'}
                    </span>
                  </div>
                </div>

                <div className="relative mt-6 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-sm text-slate-100 leading-relaxed italic">
                  "{allergyData.note}"
                </div>

                <div className="relative mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={handleCopyShareText}
                    className="flex-1 min-w-[200px] py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    Sao chép gửi Zalo/Messenger
                  </button>
                  <button
                    onClick={scrollToEdit}
                    className="py-3 px-4 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    Chỉnh sửa nhanh
                  </button>
                  <button
                    onClick={() => setShowPreviewModal(true)}
                    className="py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                    title="Xem toàn màn hình"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Khung Mã QR sắc nét */}
              <div className="lg:col-span-5 bg-white/75 backdrop-blur-xl rounded-3xl border border-white/80 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.08)] p-6 flex flex-col items-center justify-center text-center">
                <div className="bg-white p-4 rounded-3xl shadow-md border border-slate-100 mb-4">
                  <img
                    src={getQrCodeUrl()}
                    alt="Mã QR AllergyCard"
                    className="w-44 h-44 sm:w-48 sm:h-48 object-contain"
                  />
                </div>
                <p className="font-bold text-slate-800 text-sm">Quét mã xem nhanh hồ sơ</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Đưa mã QR này cho bạn bè hoặc nhân viên quán ăn để gọi món an toàn trong 1 giây.
                </p>
              </div>
            </div>

            {/* 3 Khối Bento trực quan: Được ăn (Emerald) | KHÔNG được ăn (Rose) | Ví dụ hay bị hiểu nhầm (Amber) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Khối 1: Được ăn (Emerald) */}
              <div className="bg-emerald-50/75 backdrop-blur-xl rounded-3xl border border-emerald-200/70 shadow-sm p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm shadow-emerald-500/30">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-emerald-950 text-sm">Được ăn / An toàn</h3>
                      <p className="text-[11px] text-emerald-700 font-medium">Món ưu tiên khi gọi chung</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    {allergyData.safe.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {allergyData.safe.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 text-emerald-900 border border-emerald-200 text-xs font-semibold shadow-sm"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      {item.name}
                    </span>
                  ))}
                  {allergyData.safe.length === 0 && (
                    <p className="text-xs text-emerald-700/70 italic">Chưa thêm món an toàn nào.</p>
                  )}
                </div>
              </div>

              {/* Khối 2: KHÔNG được ăn (Rose) */}
              <div className="bg-rose-50/75 backdrop-blur-xl rounded-3xl border border-rose-200/70 shadow-sm p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-sm shadow-rose-500/30">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-rose-950 text-sm">KHÔNG được ăn</h3>
                      <p className="text-[11px] text-rose-700 font-medium">Dị ứng nghiêm ngặt</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                    {allergyData.strict.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {allergyData.strict.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-white/90 border border-rose-200/80 shadow-sm"
                    >
                      <p className="font-bold text-rose-900 text-sm">{item.name}</p>
                    </div>
                  ))}
                  {allergyData.strict.length === 0 && (
                    <p className="text-xs text-rose-700/70 italic">Chưa thêm món dị ứng nào.</p>
                  )}
                </div>
              </div>

              {/* Khối 3: Ví dụ hay bị hiểu nhầm (Amber) */}
              <div className="bg-amber-50/75 backdrop-blur-xl rounded-3xl border border-amber-200/70 shadow-sm p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/30">
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-amber-950 text-sm">Hay bị hiểu nhầm</h3>
                      <p className="text-[11px] text-amber-700 font-medium">Gia vị ẩn & cần hạn chế</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                    {allergyData.strict.length + allergyData.limit.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {allergyData.strict.map((item) => (
                    <div
                      key={`mis-${item.id}`}
                      className="p-3 rounded-2xl bg-white/90 border border-amber-200/80 shadow-sm text-xs text-amber-950"
                    >
                      <span className="font-bold text-amber-700">{item.name}: </span>
                      {item.misunderstood}
                    </div>
                  ))}
                  {allergyData.limit.map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl bg-white/75 border border-amber-200/60 text-xs font-medium text-amber-900 flex items-center gap-1.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      Hạn chế: {item.name}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Khu vực Chỉnh sửa chi tiết (có thể thu gọn/mở rộng) */}
            <div
              ref={editSectionRef}
              className="bg-white/75 backdrop-blur-xl rounded-3xl border border-white/80 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.06)] p-5 sm:p-6"
            >
              <button
                onClick={() => setIsEditingCard(!isEditingCard)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">
                      Tùy chỉnh thông tin & danh sách món
                    </h3>
                    <p className="text-xs text-slate-500">
                      Bấm để {isEditingCard ? 'thu gọn' : 'mở rộng'} trình chỉnh sửa thẻ AllergyCard
                    </p>
                  </div>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                  {isEditingCard ? 'Thu gọn' : 'Mở chỉnh sửa'}
                </span>
              </button>

              {isEditingCard && (
                <div className="mt-6 pt-6 border-t border-slate-200/70 space-y-6">
                  {/* Thông tin cơ bản */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                        Tên hiển thị trên thẻ
                      </label>
                      <input
                        type="text"
                        value={allergyData.fullName}
                        onChange={(e) =>
                          persistAllergyData({ ...allergyData, fullName: e.target.value })
                        }
                        className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                        Mức độ dị ứng
                      </label>
                      <select
                        value={allergyData.severity || 'Cao'}
                        onChange={(e) =>
                          persistAllergyData({ ...allergyData, severity: e.target.value })
                        }
                        className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 focus:border-emerald-500 outline-none text-sm font-semibold"
                      >
                        <option value="Cao">Cao (Nghiêm ngặt)</option>
                        <option value="Trung bình">Trung bình</option>
                        <option value="Thấp">Thấp (Nhạy cảm nhẹ)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                        Lời nhắn ngắn cho bạn bè / nhà bếp
                      </label>
                      <textarea
                        rows="2"
                        value={allergyData.note}
                        onChange={(e) =>
                          persistAllergyData({ ...allergyData, note: e.target.value })
                        }
                        className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm resize-none"
                      />
                    </div>
                  </div>

                  {/* Form thêm/xóa 3 nhóm */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {/* Edit Strict */}
                    <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200/60 space-y-3">
                      <h4 className="font-bold text-rose-800 text-sm">Quản lý Dị ứng</h4>
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {allergyData.strict.map((item) => (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-xl bg-white border border-rose-100 flex items-start justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-bold text-rose-900">{item.name}</p>
                              <p className="text-rose-600 mt-0.5">{item.misunderstood}</p>
                            </div>
                            <button
                              onClick={() => removeStrictItem(item.id)}
                              className="text-rose-300 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Tên món dị ứng..."
                        value={newStrictName}
                        onChange={(e) => setNewStrictName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Ví dụ hay bị hiểu nhầm..."
                        value={newStrictMisunderstood}
                        onChange={(e) => setNewStrictMisunderstood(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs outline-none"
                      />
                      <button
                        onClick={addStrictItem}
                        className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Thêm dị ứng
                      </button>
                    </div>

                    {/* Edit Limit */}
                    <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/60 space-y-3">
                      <h4 className="font-bold text-amber-800 text-sm">Quản lý Hạn chế</h4>
                      <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                        {allergyData.limit.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 text-xs"
                          >
                            {item.name}
                            <button
                              onClick={() => removeLimitItem(item.id)}
                              className="text-amber-400 hover:text-amber-700 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Thêm món cần hạn chế..."
                        value={newLimitName}
                        onChange={(e) => setNewLimitName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addLimitItem()}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs outline-none"
                      />
                      <button
                        onClick={addLimitItem}
                        className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Thêm hạn chế
                      </button>
                    </div>

                    {/* Edit Safe */}
                    <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/60 space-y-3">
                      <h4 className="font-bold text-emerald-800 text-sm">Quản lý Món an toàn</h4>
                      <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                        {allergyData.safe.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 text-xs"
                          >
                            {item.name}
                            <button
                              onClick={() => removeSafeItem(item.id)}
                              className="text-emerald-400 hover:text-emerald-700 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Thêm món an toàn..."
                        value={newSafeName}
                        onChange={(e) => setNewSafeName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addSafeItem()}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs outline-none"
                      />
                      <button
                        onClick={addSafeItem}
                        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Thêm món an toàn
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ================= TAB 2: XẢ NÃO AI ================= */
          <div className="space-y-6">
            {/* Hero Voice Hub */}
            <div className="bg-white/75 backdrop-blur-2xl rounded-3xl border border-white/80 shadow-[0_20px_50px_-15px_rgba(79,70,229,0.12)] p-6 sm:p-8 text-center relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-64 h-64 bg-indigo-300/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-purple-300/20 rounded-full blur-3xl pointer-events-none" />

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Nhận diện giọng nói tiếng Việt & Phân loại tự động
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Xả hết suy nghĩ trong 1 câu nói
              </h2>
              <p className="text-slate-500 text-sm mt-1.5 max-w-xl mx-auto">
                Cứ nói lộn xộn tất cả việc đang nghĩ trong đầu, hệ thống sẽ tự động sắp xếp vào 3 nhóm gọn gàng bên dưới.
              </p>

              {/* Nút Micro trung tâm với hiệu ứng Pulse Ring */}
              <div className="my-8 flex flex-col items-center justify-center">
                <div className="relative flex items-center justify-center">
                  {isListening && (
                    <>
                      <span className="absolute w-28 h-28 rounded-full bg-rose-400/30 animate-ping" />
                      <span className="absolute w-24 h-24 rounded-full bg-rose-500/20 animate-pulse" />
                    </>
                  )}
                  <button
                    onClick={toggleListening}
                    className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center text-white shadow-xl transition-all duration-300 cursor-pointer ${
                      isListening
                        ? 'bg-gradient-to-tr from-rose-600 to-orange-500 scale-110 shadow-rose-500/35'
                        : 'bg-gradient-to-tr from-indigo-600 to-purple-600 hover:scale-105 shadow-indigo-500/35'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="w-8 h-8" />
                    ) : (
                      <Mic className="w-8 h-8" />
                    )}
                  </button>
                </div>
                <p
                  className={`mt-4 text-xs font-bold tracking-wide ${
                    isListening ? 'text-rose-600 animate-pulse' : 'text-slate-500'
                  }`}
                >
                  {isListening
                    ? 'Đang lắng nghe... Nhấn lần nữa để dừng'
                    : 'Chạm vào Micro để bắt đầu nói'}
                </p>
              </div>

              {/* Ô nhập văn bản thay thế + nút gợi ý mẫu */}
              <div className="max-w-3xl mx-auto text-left">
                <div className="bg-white/90 rounded-2xl border border-slate-200/80 shadow-inner p-3 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
                  <textarea
                    rows="3"
                    placeholder="Hoặc gõ nhanh câu nói lộn xộn của bạn vào đây..."
                    value={brainInput}
                    onChange={(e) => setBrainInput(e.target.value)}
                    className="w-full p-2 text-sm bg-transparent outline-none resize-none placeholder:text-slate-400 text-slate-800"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap gap-1.5">
                      {EXAMPLE_PROMPTS.map((ex, idx) => (
                        <button
                          key={idx}
                          onClick={() => setBrainInput(ex.text)}
                          className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Wand2 className="w-3 h-3" />
                          {ex.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handleAnalyzeBrainDump}
                      disabled={isAnalyzing}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center gap-2 shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Đang tách việc...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Phân tích & Tách việc
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Thẻ Bento kết quả */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Cột 1: Việc cần làm */}
              <div className="bg-white/75 backdrop-blur-xl rounded-3xl border border-white/80 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.06)] p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                      <CheckSquare className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm">Việc cần làm</h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                    {todosList.length}
                  </span>
                </div>

                <div className="space-y-2 flex-1 mb-4">
                  {todosList.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 p-3 rounded-2xl bg-white/90 border border-slate-100 hover:border-indigo-200 transition-all shadow-sm"
                    >
                      <input
                        type="checkbox"
                        checked={!!item.done}
                        onChange={() => toggleBrainItemDone(item)}
                        className="mt-0.5 w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                      />
                      <span
                        className={`text-sm flex-1 leading-snug ${
                          item.done ? 'line-through text-slate-400' : 'text-slate-700 font-medium'
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        onClick={() => removeBrainItem(item.id)}
                        className="text-slate-300 hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {todosList.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-8 italic">
                      Chưa có việc cần làm nào
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Thêm nhanh việc cần làm..."
                    value={newTodoText}
                    onChange={(e) => setNewTodoText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newTodoText.trim()) {
                        addBrainItem({ category: 'todo', text: newTodoText.trim() });
                        setNewTodoText('');
                      }
                    }}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs outline-none focus:border-indigo-400"
                  />
                  <button
                    onClick={() => {
                      if (!newTodoText.trim()) return;
                      addBrainItem({ category: 'todo', text: newTodoText.trim() });
                      setNewTodoText('');
                    }}
                    className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Cột 2: Lịch hẹn */}
              <div className="bg-white/75 backdrop-blur-xl rounded-3xl border border-white/80 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.06)] p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm">Lịch hẹn</h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
                    {eventsList.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {eventsList.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/70 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-amber-950 text-sm leading-snug">{ev.text}</p>
                          <p className="text-xs text-amber-700 mt-1 font-semibold">{ev.time}</p>
                        </div>
                        <button
                          onClick={() => removeBrainItem(ev.id)}
                          className="text-amber-300 hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        onClick={() => downloadICS(ev)}
                        className="mt-3 w-full py-2 rounded-xl bg-white hover:bg-amber-100/70 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Thêm vào lịch (.ics)
                      </button>
                    </div>
                  ))}
                  {eventsList.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-8 italic">
                      Chưa có lịch hẹn nào
                    </p>
                  )}
                </div>
              </div>

              {/* Cột 3: Danh sách đi chợ */}
              <div className="bg-white/75 backdrop-blur-xl rounded-3xl border border-white/80 shadow-[0_12px_40px_-15px_rgba(15,23,42,0.06)] p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <ShoppingCart className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm">Danh sách đi chợ</h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                    {shoppingList.length}
                  </span>
                </div>

                <div className="space-y-2 flex-1 mb-4">
                  {shoppingList.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 p-3 rounded-2xl bg-white/90 border border-slate-100 hover:border-emerald-200 transition-all shadow-sm"
                    >
                      <input
                        type="checkbox"
                        checked={!!item.done}
                        onChange={() => toggleBrainItemDone(item)}
                        className="mt-0.5 w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                      />
                      <span
                        className={`text-sm flex-1 leading-snug ${
                          item.done ? 'line-through text-slate-400' : 'text-slate-700 font-medium'
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        onClick={() => removeBrainItem(item.id)}
                        className="text-slate-300 hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {shoppingList.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-8 italic">
                      Chưa có món cần mua nào
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Thêm nhanh món cần mua..."
                    value={newShopText}
                    onChange={(e) => setNewShopText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newShopText.trim()) {
                        addBrainItem({ category: 'shopping', text: newShopText.trim() });
                        setNewShopText('');
                      }
                    }}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs outline-none focus:border-emerald-400"
                  />
                  <button
                    onClick={() => {
                      if (!newShopText.trim()) return;
                      addBrainItem({ category: 'shopping', text: newShopText.trim() });
                      setNewShopText('');
                    }}
                    className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Pill Bottom Navigation cho Mobile */}
      <div className="md:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-sm">
        <nav className="bg-slate-900/90 backdrop-blur-xl p-1.5 rounded-full border border-white/15 shadow-[0_12px_32px_rgba(15,23,42,0.3)] flex items-center gap-1">
          <button
            onClick={() => setActiveTab('allergy')}
            className={`flex-1 py-2.5 rounded-full flex items-center justify-center gap-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
              activeTab === 'allergy'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <QrCode className="w-4 h-4" />
            Thẻ Dị Ứng QR
          </button>
          <button
            onClick={() => setActiveTab('braindump')}
            className={`flex-1 py-2.5 rounded-full flex items-center justify-center gap-2 text-xs font-bold transition-all duration-200 cursor-pointer ${
              activeTab === 'braindump'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Brain className="w-4 h-4" />
            Xả Não AI
          </button>
        </nav>
      </div>

      {/* Modal Xem trước Toàn màn hình (Giao diện người nhận) */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-md w-full bg-white rounded-3xl overflow-hidden shadow-2xl relative my-auto border border-white/40">
            <div className="bg-gradient-to-br from-slate-900 to-emerald-950 text-white p-6 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-bold">
                  Hồ sơ ăn uống 1 chạm
                </p>
                <h2 className="text-xl font-extrabold mt-0.5">{allergyData.fullName}</h2>
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto bg-[#F8FAFC]">
              <div className="p-3.5 rounded-2xl bg-white text-slate-700 text-sm italic border border-slate-200/70 shadow-sm">
                "{allergyData.note}"
              </div>

              <div className="rounded-2xl border border-rose-200 overflow-hidden bg-rose-50/70">
                <div className="bg-rose-600 text-white px-4 py-2 font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  Tuyệt đối không ăn
                </div>
                <div className="p-3 space-y-2">
                  {allergyData.strict.map((i) => (
                    <div key={i.id} className="bg-white p-3 rounded-xl border border-rose-100 shadow-sm">
                      <p className="font-bold text-rose-900 text-sm">{i.name}</p>
                      <p className="text-xs text-rose-700 mt-1">
                        <strong>Hay bị hiểu nhầm:</strong> {i.misunderstood}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 overflow-hidden bg-amber-50/70">
                <div className="bg-amber-500 text-white px-4 py-2 font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Cần hạn chế
                </div>
                <div className="p-3 flex flex-wrap gap-2">
                  {allergyData.limit.map((i) => (
                    <span
                      key={i.id}
                      className="px-3 py-1 rounded-xl bg-white border border-amber-200 text-amber-900 text-xs font-semibold"
                    >
                      {i.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 overflow-hidden bg-emerald-50/70">
                <div className="bg-emerald-600 text-white px-4 py-2 font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Được ăn / An toàn
                </div>
                <div className="p-3 flex flex-wrap gap-2">
                  {allergyData.safe.map((i) => (
                    <span
                      key={i.id}
                      className="px-3 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-semibold"
                    >
                      {i.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-slate-100 flex gap-2.5">
              <button
                onClick={handleCopyShareText}
                className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Sao chép gửi nhóm
              </button>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}