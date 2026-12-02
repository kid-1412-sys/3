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
      <div onclick="executeSearch()" class="p-3 hover:bg-sky-50 cursor-pointer transition text-center space-y-1">
        <div class="text-xs font-bold text-sky-700">
          '${safeVal}' 성분 분석 · 의약품안전나라 / 드럭인포에서 바로 조회하기
        </div>
        <div class="text-[11px] text-slate-500">
          Enter를 누르거나 여기를 클릭하면 AI·성분 분석 및 공식 검색 링크를 제공합니다.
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

  const results = searchMedicineDatabase(query);

  if (results.length > 0) {
    selectMedicine(results[0], true);
  } else {
    // 내장 DB에 없어도 성분 지식베이스 / 식약처 공공API / Gemini AI / 공식 사이트 링크로 즉시 안내
    analyzeDrugQuery(query);
  }
}

function fillSampleSentence() {
  const sample =
    "류마티양 관절염, 골관절염, 강직성 척추염 등의 소염 및 진통에 경구 투여한다. " +
    "소화성궤양 환자는 금기이며, 간장애 및 신장애 환자는 신중히 투여할 것.";

  document.getElementById("input-custom-text").value = sample;
}

async function executeCustomTextAnalysis() {
  const text =
    (document.getElementById("input-custom-text").value || "").trim();

  if (!text) {
    alert("분석할 설명서 문장을 입력해 주세요.");
    return;
  }

  AppState.activeMultiMedicines = [];
  await analyzeCustomQuery(text);
}

// ============================================================
// 6. AI 분석
// ============================================================

async function analyzeDrugQuery(drugName, rawContextText = "") {
  navigateTo("result");
  showLoadingResult(`'${drugName}' 의약품 정보를 조회 및 분석 중입니다...`);

  try {
    const result = await window.AIService.analyzeAndSimplify({
      medicineName: drugName,
      queryText: rawContextText || drugName,
      medicineObj: null,
      isCustomText: false
    });

    const resolvedMed = result.medicine || null;
    AppState.selectedMedicine = resolvedMed;
    AppState.analysisResult = result;

    renderResult(result, resolvedMed, drugName);
    renderCompareView(result, resolvedMed, rawContextText || drugName);

  } catch (error) {
    console.error("의약품 조회/분석 오류:", error);
    alert("분석 중 오류가 발생했습니다: " + error.message);
  }
}

async function analyzeCustomQuery(text) {
  navigateTo("result");
  showLoadingResult("입력하신 문장을 분석 중입니다...");

  try {
    const result = await window.AIService.analyzeAndSimplify({
      medicineName: "직접 입력 설명서 문장",
      queryText: text,
      medicineObj: null,
      isCustomText: true
    });

    AppState.selectedMedicine = null;
    AppState.analysisResult = result;

    renderResult(result, null, "설명서 문장 분석");
    renderCompareView(result, null, text);

  } catch (error) {
    console.error("AI 분석 오류:", error);
    alert("분석 중 오류가 발생했습니다: " + error.message);
  }
}

async function selectMedicine(med, shouldNavigate = true, multiMedicines = null) {
  AppState.selectedMedicine = med;

  if (Array.isArray(multiMedicines)) {
    AppState.activeMultiMedicines = multiMedicines;
  }

  if (shouldNavigate) {
    navigateTo("result");
    showLoadingResult(
      `'${med.itemName}'의 정보를 분석하고 있습니다...`
    );
  }

  try {
    const result = await window.AIService.analyzeAndSimplify({
      medicineName: med.itemName,
      queryText:
        `${med.officialDoc.efficacy} ${med.officialDoc.dosage}`,
      medicineObj: med,
      isCustomText: false
    });

    AppState.analysisResult = result;

    renderResult(result, med);
    renderCompareView(result, med);

  } catch (error) {
    console.error("의약품 분석 실패:", error);
    alert("의약품 분석 중 오류가 발생했습니다: " + error.message);
  }
}

function showLoadingResult(message) {
  document.getElementById("result-medicine-title").innerText =
    "AI 분석 진행 중...";

  document.getElementById("result-summary").innerHTML = `
    <div class="flex items-center gap-3 text-sky-700 py-4 text-base">
      <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-sky-600"></div>
      <span>${escapeHtml(message)}</span>
    </div>
  `;

  document.getElementById("result-key-effects").innerHTML =
    "<li class='text-slate-400'>자료를 불러오는 중...</li>";

  document.getElementById("result-dosage-text").innerText =
    "복용 안내를 확인하는 중...";

  document.getElementById("result-warnings").innerHTML =
    "<div class='text-slate-400'>주의사항 추출 중...</div>";

  document.getElementById("result-terms-grid").innerHTML = "";

  const extLinks = document.getElementById("result-external-links");
  if (extLinks) extLinks.classList.add("hidden");
}

// ============================================================
// 7. 분석 결과 표시
// ============================================================

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMultiMedicineBar(currentMed) {
  const bar = document.getElementById("result-multi-meds-bar");
  const list = document.getElementById("result-multi-meds-list");
  const label = document.getElementById("result-multi-meds-label");

  if (!bar || !list) return;

  const meds = AppState.activeMultiMedicines || [];
  if (meds.length <= 1) {
    bar.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  bar.classList.remove("hidden");
  if (label) {
    label.innerText = `처방전·약봉투에서 ${meds.length}개의 의약품이 인식되었습니다. 약품을 선택해 확인하세요:`;
  }

  list.innerHTML = meds.map((med, idx) => {
    const isActive = currentMed && currentMed.id === med.id;
    const shortName = med.itemName.split("(")[0];
    return `
      <button onclick="switchActiveOcrMedicine('${med.id}')"
        class="px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
          isActive
            ? "bg-sky-600 text-white border-sky-600 shadow-sm"
            : "bg-white text-sky-800 border-sky-200 hover:bg-sky-100"
        }">
        ${idx + 1}. ${escapeHtml(shortName)}
      </button>
    `;
  }).join("");
}

function switchActiveOcrMedicine(medId) {
  const med =
    (AppState.activeMultiMedicines || []).find(m => m.id === medId) ||
    getMedicineById(medId);

  if (med) {
    selectMedicine(med, false, AppState.activeMultiMedicines);
  }
}

function renderResult(result, med, fallbackTitle = "") {
  renderMultiMedicineBar(med);

  const badge = document.getElementById("result-model-badge");
  badge.innerText = result.modelLabel || "AI 쉬운 설명";

  if (result.isLiveModel) {
    badge.className =
      "px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300";
  } else {
    badge.className =
      "px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200";
  }

  document.getElementById("result-medicine-title").innerText =
    med ? med.itemName : (fallbackTitle || "의약품 쉬운 설명");

  document.getElementById("result-item-category").innerText =
    med
      ? `${med.entpName} | ${med.category} (${med.type})`
      : (fallbackTitle && fallbackTitle !== "설명서 문장 분석"
          ? "성분·AI 분석 및 공식 포털 조회"
          : "처방전·설명서 텍스트 분석");

  document.getElementById("result-summary").innerText =
    result.summary || "";

  // 의약품안전나라 / 드럭인포 / 약학정보원 바로가기 링크 표시
  const extLinks = document.getElementById("result-external-links");
  const sources = med?.sources || result.externalSources;
  if (extLinks && sources) {
    extLinks.classList.remove("hidden");
    extLinks.innerHTML = `
      <span class="font-bold text-slate-600">공식 상세 조회:</span>
      <a href="${sources.nedrug}" target="_blank" rel="noopener noreferrer"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-sky-700 font-semibold hover:bg-sky-50 transition">
        의약품안전나라(식약처) <i data-lucide="external-link" class="w-3 h-3"></i>
      </a>
      <a href="${sources.drugInfo}" target="_blank" rel="noopener noreferrer"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 transition">
        드럭인포(DrugInfo) <i data-lucide="external-link" class="w-3 h-3"></i>
      </a>
      <a href="${sources.healthKr}" target="_blank" rel="noopener noreferrer"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-700 font-semibold hover:bg-teal-50 transition">
        약학정보원 <i data-lucide="external-link" class="w-3 h-3"></i>
      </a>
    `;
  } else if (extLinks) {
    extLinks.classList.add("hidden");
  }

  const effectsContainer =
    document.getElementById("result-key-effects");

  effectsContainer.innerHTML = (result.keyEffects || []).map(effect => `
    <li class="flex items-start gap-2.5">
      <i data-lucide="check"
        class="w-4 h-4 text-teal-600 shrink-0 mt-1"></i>
      <span>${escapeHtml(effect)}</span>
    </li>
  `).join("");

  document.getElementById("result-dosage-text").innerText =
    result.safeDosage || "복용 방법 정보가 제공되지 않았습니다.";

  const warningsContainer =
    document.getElementById("result-warnings");

  warningsContainer.innerHTML = (result.warnings || []).map(warning => `
    <div class="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-950 font-medium text-xs sm:text-sm flex items-start gap-2">
      <i data-lucide="alert-circle"
        class="w-4 h-4 text-amber-600 shrink-0 mt-0.5"></i>
      <span>${escapeHtml(warning)}</span>
    </div>
  `).join("");

  const termsContainer =
    document.getElementById("result-terms-grid");

  if (result.termsExplained && result.termsExplained.length > 0) {
    termsContainer.innerHTML = result.termsExplained.map(term => `
      <button type="button"
        class="result-term-btn px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-semibold flex items-center gap-1.5 transition"
        data-term="${escapeHtml(term.term)}"
        data-simple="${escapeHtml(term.meaning)}"
        data-desc="${escapeHtml(term.detail || "")}"
        data-category="${escapeHtml(term.category || "의약 전문용어")}">
        <i data-lucide="info" class="w-3.5 h-3.5 text-indigo-600"></i>
        <span><strong>${escapeHtml(term.term)}</strong>: ${escapeHtml(term.meaning)}</span>
      </button>
    `).join("");
  } else {
    termsContainer.innerHTML =
      "<p class='text-xs text-slate-500'>발견된 특수 전문 용어가 없습니다.</p>";
  }

  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

// ============================================================
// 8. 원문과 쉬운 설명 비교
// ============================================================

function renderCompareView(result, med, rawUserText = "") {
  const effOfficial =
    document.getElementById("compare-official-efficacy");

  const dosOfficial =
    document.getElementById("compare-official-dosage");

  const preOfficial =
    document.getElementById("compare-official-precautions");

  const effEasy =
    document.getElementById("compare-easy-efficacy");

  const dosEasy =
    document.getElementById("compare-easy-dosage");

  const preEasy =
    document.getElementById("compare-easy-precautions");

  if (med) {
    effOfficial.innerHTML =
      highlightMedicalTerms(med.officialDoc.efficacy);

    dosOfficial.innerHTML =
      highlightMedicalTerms(med.officialDoc.dosage);

    preOfficial.innerHTML =
      highlightMedicalTerms(med.officialDoc.precautions);

  } else {
    effOfficial.innerHTML =
      highlightMedicalTerms(rawUserText || "입력된 원문");

    dosOfficial.innerText = "원문 미제공 (의약품안전나라·드럭인포 원문 링크 참조)";
    preOfficial.innerText = "원문 미제공";
  }

  effEasy.innerHTML = `
    <p class="font-bold text-sky-900 mb-2">${escapeHtml(result.summary || "")}</p>
    <ul class="space-y-1 list-disc list-inside text-xs sm:text-sm text-slate-700">
      ${(result.keyEffects || []).map(effect => `<li>${escapeHtml(effect)}</li>`).join("")}
    </ul>
  `;

  dosEasy.innerHTML =
    `<p class="text-xs sm:text-sm text-slate-800">${escapeHtml(result.safeDosage || "")}</p>`;

  preEasy.innerHTML = `
    <div class="space-y-1.5 text-xs sm:text-sm">
      ${(result.warnings || []).map(warning =>
        `<div class="font-medium text-amber-900">${escapeHtml(warning)}</div>`
      ).join("")}
    </div>
  `;
}

// ============================================================
// 9. OCR 이미지 업로드
// ============================================================

function setupDragAndDrop() {
  const dropzone = document.getElementById("ocr-dropzone");

  if (!dropzone) return;

  ["dragenter", "dragover"].forEach(eventName => {
    dropzone.addEventListener(eventName, event => {
      event.preventDefault();
      dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    dropzone.addEventListener(eventName, event => {
      event.preventDefault();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", event => {
    const files = event.dataTransfer.files;

    if (files.length > 0) {
      processImageFile(files[0]);
    }
  });
}

function handleFileSelect(event) {
  const file = event.target.files[0];

  if (file) {
    processImageFile(file);
  }
}

function processImageFile(file) {
  if (!file.type.startsWith("image/")) {
    alert("이미지 파일만 업로드할 수 있습니다.");
    return;
  }

  const reader = new FileReader();

  reader.onload = event => {
    AppState.selectedMedicine = null;
    AppState.analysisResult = null;
    AppState.ocrRawText = "";
    AppState.ocrMatchedMedicines = [];
    AppState.ocrDetectedDrugLines = [];
    AppState.activeMultiMedicines = [];

    runOCR(event.target.result);
  };

  reader.onerror = () => {
    alert("이미지 파일을 읽지 못했습니다.");
  };

  reader.readAsDataURL(file);
}

// ============================================================
// 10. OCR 실행
// ============================================================

async function runOCR(imageSource) {
  const previewBox =
    document.getElementById("ocr-preview-container");

  const previewImg =
    document.getElementById("ocr-preview-img");

  const progressBox =
    document.getElementById("ocr-progress-box");

  const progressBar =
    document.getElementById("ocr-progress-bar");

  const statusText =
    document.getElementById("ocr-status-text");

  const percentText =
    document.getElementById("ocr-percent");

  const resultBox =
    document.getElementById("ocr-result-box");

  const textOutput =
    document.getElementById("ocr-extracted-text");

  const matchedBox =
    document.getElementById("ocr-matched-medicines");

  previewBox.classList.remove("hidden");
  previewImg.src = imageSource;

  progressBox.classList.remove("hidden");
  resultBox.classList.add("hidden");

  progressBar.style.width = "5%";
  statusText.innerText = "OCR 엔진을 초기화하는 중...";
  percentText.innerText = "5%";

  try {
    const engine = window.OCREngine;

    if (!engine || typeof engine.recognize !== "function") {
      throw new Error(
        "OCR 엔진을 찾을 수 없습니다. ocr.js 연결을 확인해 주세요."
      );
    }

    const ocrResult = await engine.recognize(
      imageSource,
      message => {
        if (message.status === "recognizing text") {
          const percent =
            Math.round((message.progress || 0) * 100);

          progressBar.style.width = `${percent}%`;
          percentText.innerText = `${percent}%`;

          statusText.innerText =
            `문서 내 글자를 읽는 중... (${percent}%)`;
        } else {
          statusText.innerText =
            message.status || "인식 진행 중...";
        }
      }
    );

    const recognizedText =
      (ocrResult.rawText || "").trim();

    if (!recognizedText) {
      throw new Error(
        "이미지에서 글자를 인식하지 못했습니다. 더 선명한 사진을 사용해 주세요."
      );
    }

    // OCR 원문 및 인식된 약품 후보 저장
    AppState.ocrRawText = recognizedText;
    AppState.selectedMedicine = null;
    AppState.ocrMatchedMedicines = ocrResult.parsedMedicines || [];
    AppState.ocrDetectedDrugLines = ocrResult.detectedDrugLines || [];

    textOutput.value = recognizedText;

    progressBar.style.width = "100%";
    percentText.innerText = "100%";
    statusText.innerText = "글자 인식이 완료되었습니다.";

    resultBox.classList.remove("hidden");

    const matchedMedicines = AppState.ocrMatchedMedicines;
    const detectedLines = AppState.ocrDetectedDrugLines;

    if (matchedMedicines.length > 0) {
      matchedBox.innerHTML = `
        <div class="font-bold text-emerald-800">
          의약품 데이터베이스에서 ${matchedMedicines.length}개의 약품 후보를 찾았습니다! (클릭 시 바로 설명 보기)
        </div>
        <div class="mt-2 flex flex-wrap gap-2">
          ${matchedMedicines.map(medicine => `
            <button type="button" onclick="openMatchedOcrMedicine('${medicine.id}')"
              class="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold shadow-sm transition">
              ${escapeHtml(medicine.itemName)}
            </button>
          `).join("")}
        </div>
        <p class="text-[11px] text-emerald-700 mt-2">
          아래 버튼을 누르시면 인식된 약품의 쉬운 설명·복용법·주의사항 화면으로 이동합니다.
        </p>
      `;
    } else if (detectedLines.length > 0) {
      matchedBox.innerHTML = `
        <div class="font-bold text-sky-800">
          인식된 약품명 후보 (내장 DB 미등록 약품):
        </div>
        <div class="mt-2 flex flex-wrap gap-2">
          ${detectedLines.map((line, idx) => `
            <button type="button" onclick="analyzeDetectedDrugLine(${idx})"
              class="px-3 py-1.5 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 text-xs font-bold shadow-sm transition">
              ${escapeHtml(line)}
            </button>
          `).join("")}
        </div>
        <p class="text-xs text-slate-600 mt-2">
          위 약품명을 클릭하거나 아래 버튼을 누르시면 성분·계열 분석 및 의약품안전나라·드럭인포 조회로 연결합니다. (글자가 잘못 인식되었다면 위 입력창에서 수정 후 누르세요)
        </p>
      `;
    } else {
      matchedBox.innerHTML = `
        <p class="text-sm text-slate-600">
          데이터베이스에서 일치하는 의약품을 찾지 못했습니다.
          인식된 원문을 수정하거나 확인한 뒤 AI 분석을 진행할 수 있습니다.
        </p>
      `;
    }

    if (typeof lucide !== "undefined") {
      lucide.createIcons();
    }

  } catch (error) {
    console.error("OCR 오류:", error);

    statusText.innerText =
      "OCR 인식 중 오류 발생: " + error.message;

    progressBar.style.width = "5%";

    alert(
      "이미지에서 글자를 읽는 중 오류가 발생했습니다: " +
      error.message
    );
  }
}

function openMatchedOcrMedicine(medId) {
  const med = getMedicineById(medId);
  if (med) {
    selectMedicine(med, true, AppState.ocrMatchedMedicines);
  }
}

function analyzeDetectedDrugLine(idx) {
  const line = (AppState.ocrDetectedDrugLines || [])[idx];
  const text = (document.getElementById("ocr-extracted-text").value || AppState.ocrRawText || "").trim();
  if (line) {
    AppState.activeMultiMedicines = [];
    analyzeDrugQuery(line, text);
  }
}

// ============================================================
// 11. OCR 결과 분석
// ============================================================

function analyzeFromOcr() {
  const text =
    (document.getElementById("ocr-extracted-text").value ||
    AppState.ocrRawText || "").trim();

  if (!text) {
    alert("인식된 텍스트가 없습니다.");
    return;
  }

  const engine = window.OCREngine;

  // 사용자가 텍스트 박스를 직접 수정했을 수 있으므로 현재 텍스트 기준으로 재매칭
  const matchedMedicines =
    engine && typeof engine.extractMedicineCandidates === "function"
      ? engine.extractMedicineCandidates(text)
      : (AppState.ocrMatchedMedicines || []);

  const detectedDrugLines =
    engine && typeof engine.extractDrugNameLines === "function"
      ? engine.extractDrugNameLines(text)
      : (AppState.ocrDetectedDrugLines || []);

  AppState.ocrMatchedMedicines = matchedMedicines;
  AppState.ocrDetectedDrugLines = detectedDrugLines;

  // 1) DB에서 매칭된 약품이 있으면 해당 약품(단일 또는 다중)을 정확히 분석·표시!
  if (matchedMedicines.length > 0) {
    selectMedicine(matchedMedicines[0], true, matchedMedicines);
    return;
  }

  // 2) DB 미등록 약품명 줄이 추출되었으면 '처방전' 헤더가 아닌 실제 약품명으로 조회/분석!
  AppState.activeMultiMedicines = [];
  if (detectedDrugLines.length > 0) {
    analyzeDrugQuery(detectedDrugLines[0], text);
    return;
  }

  // 3) 일반 문장인 경우 원문 텍스트 분석
  analyzeCustomQuery(text);
}

function resetOcr() {
  document
    .getElementById("ocr-preview-container")
    .classList.add("hidden");

  document.getElementById("file-input").value = "";

  AppState.ocrRawText = "";
  AppState.ocrMatchedMedicines = [];
  AppState.ocrDetectedDrugLines = [];
  AppState.activeMultiMedicines = [];
  AppState.selectedMedicine = null;
  AppState.analysisResult = null;
}

// ============================================================
// 12. 가상 OCR 샘플 이미지
// ============================================================

function loadSampleImage(type) {
  const canvas = document.createElement("canvas");

  canvas.width = 600;
  canvas.height = 340;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 580, 320);

  ctx.fillStyle = "#0284c7";
  ctx.fillRect(10, 10, 580, 45);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("처 방 전 (환자 보관용)", 210, 38);

  ctx.fillStyle = "#1e293b";
  ctx.font = "14px sans-serif";
  ctx.fillText("발행일자: 2026년 11월 16일", 30, 80);

  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(30, 95);
  ctx.lineTo(570, 95);
  ctx.stroke();

  ctx.font = "bold 16px sans-serif";
  ctx.fillStyle = "#0f172a";
  ctx.fillText("[처방 의약품 명칭]", 30, 130);

  ctx.font = "bold 18px sans-serif";

  if (type === "tylenol") {
    ctx.fillText("1. 타이레놀정 500mg", 30, 165);
    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("용법: 처방된 용법에 따라 복용", 30, 215);
    ctx.fillText("주의사항: 의약품 설명서를 확인하세요.", 30, 245);
  } else if (type === "ezn6") {
    ctx.fillText("1. 이지엔6애니연질캡슐", 30, 165);
    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("용법: 1일 3회 식후 복용", 30, 215);
    ctx.fillText("주의사항: 식사 후 물과 함께 복용하세요.", 30, 245);
  } else if (type === "multi") {
    ctx.fillText("1. 록소닌정 60mg", 30, 162);
    ctx.fillText("2. 무코스타정 100mg", 30, 192);
    ctx.fillText("3. 오구멘틴정 625mg", 30, 222);
    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("용법: 1일 3회 식후 30분 복용 (5일분)", 30, 260);
    ctx.fillText("주의사항: 항생제는 처방 일수까지 끝까지 복용하세요.", 30, 288);
  } else {
    ctx.fillText("1. 탁센연질캡슐", 30, 165);
    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("용법: 12시간 간격 식후 복용", 30, 215);
    ctx.fillText("주의사항: 공복 복용을 피하세요.", 30, 245);
  }

  runOCR(canvas.toDataURL("image/png"));
}

// ============================================================
// 13. 전문 용어 모달
// ============================================================

function setupMedicalTermClickDelegation() {
  document.addEventListener("click", event => {
    const termTrigger = event.target.closest(".medical-term, .result-term-btn");

    if (termTrigger) {
      showTermDetail(
        termTrigger.dataset.term,
        termTrigger.dataset.simple,
        termTrigger.dataset.desc,
        termTrigger.dataset.category || "의약 전문용어"
      );
    }
  });
}

function showTermDetail(
  term,
  simple,
  desc,
  category = "의약 전문용어"
) {
  document.getElementById("modal-term-name").innerText = term;

  document.getElementById("modal-term-simple").innerText =
    `쉬운 의미: ${simple}`;

  document.getElementById("modal-term-desc").innerText =
    desc ||
    MEDICAL_TERMS_DICTIONARY[term]?.detail ||
    "의약 전문용어 설명입니다.";

  document.getElementById("modal-term-category").innerText =
    category;

  document.getElementById("term-modal").classList.remove("hidden");
}

function closeTermModal(event) {
  if (
    event &&
    event.target !== event.currentTarget &&
    !event.target.closest("button")
  ) {
    return;
  }

  document.getElementById("term-modal").classList.add("hidden");
}

// ============================================================
// 14. Gemini API & 식약처 공공 API 키 설정
// ============================================================

function openApiModal() {
  const modal = document.getElementById("api-modal");
  const input = document.getElementById("input-api-key");
  const mfdsInput = document.getElementById("input-mfds-api-key");

  input.value = window.AIService.getApiKey();
  if (mfdsInput) {
    mfdsInput.value = window.AIService.getMfdsApiKey();
  }

  modal.classList.remove("hidden");
}

function closeApiModal(event) {
  if (
    event &&
    event.target !== event.currentTarget &&
    !event.target.closest("button")
  ) {
    return;
  }

  document.getElementById("api-modal").classList.add("hidden");
}

function saveApiKey() {
  const input = document.getElementById("input-api-key");
  const mfdsInput = document.getElementById("input-mfds-api-key");
  const key = input.value.trim();
  const mfdsKey = mfdsInput ? mfdsInput.value.trim() : "";

  window.AIService.setApiKey(key);
  if (typeof window.AIService.setMfdsApiKey === "function") {
    window.AIService.setMfdsApiKey(mfdsKey);
  }

  updateApiStatusBadge();
  closeApiModal();

  alert(
    key || mfdsKey
      ? "API 설정이 저장되었습니다."
      : "API 키가 삭제되었습니다. 무료 로컬 RAG 모드로 전환됩니다."
  );
}

function clearApiKey() {
  window.AIService.setApiKey("");
  if (typeof window.AIService.setMfdsApiKey === "function") {
    window.AIService.setMfdsApiKey("");
  }

  document.getElementById("input-api-key").value = "";
  const mfdsInput = document.getElementById("input-mfds-api-key");
  if (mfdsInput) mfdsInput.value = "";

  updateApiStatusBadge();
  closeApiModal();

  alert("API 키가 삭제되었습니다.");
}

function updateApiStatusBadge() {
  const badge = document.getElementById("api-status-badge");

  if (!badge || !window.AIService) return;

  const hasGemini = window.AIService.hasApiKey();
  const hasMfds =
    typeof window.AIService.hasMfdsApiKey === "function" &&
    window.AIService.hasMfdsApiKey();

  if (hasGemini && hasMfds) {
    badge.innerText = "AI + 식약처API 연동";
    badge.parentElement.className =
      "px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 transition";
  } else if (hasGemini) {
    badge.innerText = "Gemini AI 연동됨";
    badge.parentElement.className =
      "px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 transition";
  } else if (hasMfds) {
    badge.innerText = "식약처 API 연동됨";
    badge.parentElement.className =
      "px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-700 text-xs font-semibold flex items-center gap-1.5 transition";
  } else {
    badge.innerText = "무료 로컬 RAG 모드";
    badge.parentElement.className =
      "px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-700 text-xs font-semibold flex items-center gap-1.5 transition";
  }
}
