/**
 * AI 의약품 정보 쉬운 설명 서비스
 * 메인 애플리케이션 컨트롤러
 */

const AppState = {
  currentTab: "home",
  selectedMedicine: null,
  analysisResult: null,
  ocrRawText: "",
  ocrMatchedMedicines: [],
  ocrDetectedDrugLines: [],
  activeMultiMedicines: [],
  showAllQuickMeds: false,
  isSpeaking: false,
  speechUtterance: null
};

// ============================================================
// 1. 초기화
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }

  const initialHash = window.location.hash.replace("#", "") || "home";
  navigateTo(initialHash);

  renderQuickMedicines();
  updateApiStatusBadge();
  setupMedicalTermClickDelegation();
  setupDragAndDrop();
});

// ============================================================
// 2. 내비게이션
// ============================================================

function navigateTo(tabId) {
  const validTabs = [
    "home", "search", "ocr", "result", "compare", "sources"
  ];

  const targetTab = validTabs.includes(tabId) ? tabId : "home";
  AppState.currentTab = targetTab;

  document.querySelectorAll(".view-panel").forEach(panel => {
    panel.classList.add("hidden");
  });

  const activePanel = document.getElementById(`view-${targetTab}`);

  if (activePanel) {
    activePanel.classList.remove("hidden");
  }

  document.querySelectorAll(".nav-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.target === targetTab);
  });

  window.location.hash = targetTab;
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

// ============================================================
// 3. 접근성 기능
// ============================================================

function changeFontSize(size) {
  const root = document.documentElement;

  const btnSm = document.getElementById("btn-font-sm");
  const btnMd = document.getElementById("btn-font-md");
  const btnLg = document.getElementById("btn-font-lg");

  root.classList.remove("font-large", "font-xlarge");

  [btnSm, btnMd, btnLg].forEach(button => {
    if (button) {
      button.className =
        "px-2 py-1 rounded hover:bg-white transition text-xs";
    }
  });

  if (size === "small") {
    btnSm.className =
      "px-2 py-1 rounded bg-white shadow-sm font-bold text-sky-700 text-xs";
  } else if (size === "large") {
    root.classList.add("font-xlarge");
    btnLg.className =
      "px-2 py-1 rounded bg-white shadow-sm font-bold text-sky-700 text-xs";
  } else {
    btnMd.className =
      "px-2 py-1 rounded bg-white shadow-sm font-bold text-sky-700 text-xs";
  }
}

function toggleHighContrast() {
  const root = document.documentElement;
  root.classList.toggle("high-contrast");

  const button = document.getElementById("btn-high-contrast");

  if (root.classList.contains("high-contrast")) {
    button.classList.add("bg-amber-400", "text-black", "font-black");
  } else {
    button.classList.remove("bg-amber-400", "text-black", "font-black");
  }
}

function toggleTTS() {
  if (!("speechSynthesis" in window)) {
    alert("현재 브라우저는 음성 합성 기능을 지원하지 않습니다.");
    return;
  }

  const synth = window.speechSynthesis;
  const button = document.getElementById("btn-tts");
  const label = document.getElementById("tts-label");

  if (AppState.isSpeaking) {
    synth.cancel();
    AppState.isSpeaking = false;
    label.innerText = "소리내어 읽기";
    button.classList.remove("speaking-active");
    return;
  }

  let textToSpeak = "";

  if (AppState.analysisResult) {
    const title = AppState.selectedMedicine
      ? AppState.selectedMedicine.itemName
      : "의약품 쉬운 설명";

    const result = AppState.analysisResult;

    textToSpeak =
      `${title}에 대한 설명입니다. ${result.summary}. ` +
      `주요 효과로는 ${(result.keyEffects || []).join(", ")}. ` +
      `주의사항입니다. ${(result.warnings || []).join(". ")}`;
  } else {
    textToSpeak = "분석된 의약품 정보가 없습니다.";
  }

  const utterance = new SpeechSynthesisUtterance(textToSpeak);

  utterance.lang = "ko-KR";
  utterance.rate = 0.9;
  utterance.pitch = 1.0;

  utterance.onstart = () => {
    AppState.isSpeaking = true;
    label.innerText = "낭독 일시중지";
    button.classList.add("speaking-active");
  };

  utterance.onend = utterance.onerror = () => {
    AppState.isSpeaking = false;
    label.innerText = "소리내어 읽기";
    button.classList.remove("speaking-active");
  };

  AppState.speechUtterance = utterance;
  synth.speak(utterance);
}

// ============================================================
// 4. 의약품 목록
// ============================================================

function toggleShowAllQuickMedicines() {
  AppState.showAllQuickMeds = !AppState.showAllQuickMeds;
  renderQuickMedicines();
}

function renderQuickMedicines() {
  const container = document.getElementById("quick-medicines-grid");
  const toggleBtn = document.getElementById("btn-toggle-all-medicines");
  const countBadge = document.getElementById("home-db-count-badge");

  if (!container || typeof MEDICINE_DATABASE === "undefined") {
    return;
  }

  const totalCount = MEDICINE_DATABASE.length;
  if (countBadge) {
    countBadge.innerText = `식약처 · 드럭인포 공식 연계 (${totalCount}종 탑재)`;
  }

  const featured =
    typeof getFeaturedMedicines === "function"
      ? getFeaturedMedicines()
      : MEDICINE_DATABASE.slice(0, 10);

  const listToRender = AppState.showAllQuickMeds ? MEDICINE_DATABASE : featured;

  if (toggleBtn) {
    toggleBtn.innerText = AppState.showAllQuickMeds
      ? "대표 10종만 간단히 보기"
      : `등록된 전체 의약품 더 보기 (${totalCount}종)`;
  }

  container.innerHTML = listToRender.map(med => {
    const shortName = med.itemName.split("(")[0];

    const subName = med.itemName.includes("(")
      ? med.itemName.substring(med.itemName.indexOf("("))
      : "";

    return `
      <div onclick="handleQuickSelect('${med.id}')"
        class="card-soft p-3.5 cursor-pointer hover:border-sky-400 group transition flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between mb-1">
            <span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">
              ${med.category.split("·")[0].split("(")[0]}
            </span>
            <span class="text-[10px] text-slate-400 truncate max-w-[90px]">${med.entpName}</span>
          </div>
          <h4 class="font-bold text-sm text-slate-800">${shortName}</h4>
          <p class="text-[11px] text-slate-500 truncate">${subName}</p>
        </div>
        <div class="mt-2.5 pt-2 border-t border-slate-100 text-xs text-sky-600 font-semibold">
          쉬운 설명 보기
        </div>
      </div>
    `;
  }).join("");

  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

function handleQuickSelect(medId) {
  const med = getMedicineById(medId);

  if (med) {
    AppState.activeMultiMedicines = [];
    selectMedicine(med, true);
  }
}

// ============================================================
// 5. 의약품 검색
// ============================================================

function switchSearchTab(type) {
  const tabName = document.getElementById("btn-tab-search-name");
  const tabText = document.getElementById("btn-tab-search-text");

  const secName = document.getElementById("section-search-name");
  const secText = document.getElementById("section-search-text");

  if (type === "name") {
    tabName.className =
      "flex-1 py-3 text-center font-bold border-b-2 border-sky-600 text-sky-700";

    tabText.className =
      "flex-1 py-3 text-center font-medium text-slate-500 hover:text-slate-800";

    secName.classList.remove("hidden");
    secText.classList.add("hidden");
  } else {
    tabText.className =
      "flex-1 py-3 text-center font-bold border-b-2 border-teal-600 text-teal-700";

    tabName.className =
      "flex-1 py-3 text-center font-medium text-slate-500 hover:text-slate-800";

    secText.classList.remove("hidden");
    secName.classList.add("hidden");
  }
}

function handleNameSearchInput(value) {
  const list = document.getElementById("autocomplete-list");

  if (!value || !value.trim()) {
    list.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  const trimmed = value.trim();
  const results = searchMedicineDatabase(trimmed);

  list.classList.remove("hidden");

  if (!results.length) {
    const safeVal = escapeHtml(trimmed);
    list.innerHTML = `
      <div onclick="executeSearch()" class="p-3.5 hover:bg-amber-50 cursor-pointer transition text-center space-y-1">
        <div class="text-xs font-bold text-amber-800">
          '${safeVal}' — 아직 등록되지 않은 데이터입니다. 다른 자료들을 참고해주십시오.
        </div>
        <div class="text-[11px] text-slate-500">
          클릭하거나 Enter를 누르시면 의약품안전나라 · 약학정보원 · 드럭인포 공식 조회 링크로 연결합니다.
        </div>
      </div>
    `;
    return;
  }

  list.innerHTML = results.slice(0, 10).map(item => `
    <div onclick="selectMedicineFromSearch('${item.id}')"
      class="p-3 hover:bg-sky-50 cursor-pointer transition">
      <div class="font-bold text-sm text-slate-800">${item.itemName}</div>
      <div class="text-xs text-slate-500">
        ${item.entpName} | ${item.category} | ${item.ingredients}
      </div>
    </div>
  `).join("");
}

function selectMedicineFromSearch(medId) {
  const med = getMedicineById(medId);

  if (med) {
    document.getElementById("autocomplete-list").classList.add("hidden");
    AppState.activeMultiMedicines = [];
    selectMedicine(med, true);
  }
}

function selectQuickSearch(term) {
  const input = document.getElementById("input-medicine-name");

  input.value = term;
  handleNameSearchInput(term);
  executeSearch();
}

function executeSearch() {
  const input = document.getElementById("input-medicine-name");
  const query = (input.value || "").trim();

  if (!query) {
    alert("검색할 의약품 이름을 입력해 주세요.");
    return;
  }

  document.getElementById("autocomplete-list").classList.add("hidden");
  AppState.activeMultiMedicines = [];

  const results
