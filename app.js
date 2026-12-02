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

  // 기본 의약품을 자동 선택하지 않음.
  // OCR에서 인식한 처방전의 약품 정보와 혼동되는 것을 방지.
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
      ? med.itemName.substring(med.itemName
