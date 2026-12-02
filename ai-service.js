/**
 * AI 의약품 정보 쉬운 설명 서비스 - 딥러닝 생성형 AI 및 RAG 파이프라인 엔진
 *
 * 기능:
 * 1. Google Gemini API (사전 학습 딥러닝 모델) 실시간 통신 (모델 자동 폴백 지원)
 * 2. RAG (검색증강생성): 식약처 e약은요·의약품안전나라·드럭인포 기반 DB 및 공공 API 조회
 * 3. 의료 안전성 가이드라인 주입 (복용량 변경 금지, 원문 기반 사실성 엄수)
 * 4. API 키 미등록 또는 오류 시 정밀 로컬 RAG + 성분 지식 Fallback 모드 전환
 */

class AIService {
  constructor() {
    this.storageKey = "easypharm_gemini_api_key";
    this.mfdsStorageKey = "easypharm_mfds_api_key";
    this.apiKey = localStorage.getItem(this.storageKey) || "";
    this.mfdsApiKey = localStorage.getItem(this.mfdsStorageKey) || "";
    this.modelName = "gemini-2.5-flash";
    this.fallbackModels = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
  }

  /**
   * Gemini API 키 저장 및 갱신
   */
  setApiKey(key) {
    this.apiKey = (key || "").trim();
    if (this.apiKey) {
      localStorage.setItem(this.storageKey, this.apiKey);
    } else {
      localStorage.removeItem(this.storageKey);
    }
  }

  getApiKey() {
    return this.apiKey;
  }

  hasApiKey() {
    return Boolean(this.apiKey && this.apiKey.length > 10);
  }

  /**
   * 식약처 e약은요 공공데이터 API 키 저장 및 갱신 (선택 사항)
   */
  setMfdsApiKey(key) {
    this.mfdsApiKey = (key || "").trim();
    if (this.mfdsApiKey) {
      localStorage.setItem(this.mfdsStorageKey, this.mfdsApiKey);
    } else {
      localStorage.removeItem(this.mfdsStorageKey);
    }
  }

  getMfdsApiKey() {
    return this.mfdsApiKey;
  }

  hasMfdsApiKey() {
    return Boolean(this.mfdsApiKey && this.mfdsApiKey.length > 10);
  }

  /**
   * HTML 태그 제거 유틸 (공공데이터 e약은요 응답 정제용)
   */
  stripHtmlTags(html) {
    if (!html || typeof html !== "string") return "";
    return html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/p>/gi, " ")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * 식약처 e약은요 공공데이터 API 실시간 조회 (API 키 등록 시)
   */
  async fetchFromMfdsApi(drugName) {
    if (!this.hasMfdsApiKey() || !drugName) return null;

    const cleanName = drugName.split("(")[0].trim();
    if (cleanName.length < 2) return null;

    const rawKey = this.mfdsApiKey;
    const encodedKey = rawKey.includes("%") ? rawKey : encodeURIComponent(rawKey);
    const url =
      `https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList` +
      `?serviceKey=${encodedKey}&type=json&pageNo=1&numOfRows=5&itemName=${encodeURIComponent(cleanName)}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) return null;

      const data = await response.json();
      const items = data?.body?.items;
      if (!Array.isArray(items) || items.length === 0) return null;

      const item = items[0];
      const itemName = item.itemName || cleanName;
      const itemSeq = item.itemSeq || "";
      const efficacy = this.stripHtmlTags(item.efcyQesitm) || "공식 효능·효과 정보 확인 필요";
      const dosage = this.stripHtmlTags(item.useMethodQesitm) || "의사·약사 지시 및 제품 설명서 기준 복용";
      const precautions = [
        this.stripHtmlTags(item.atpnWarnQesitm),
        this.stripHtmlTags(item.atpnQesitm),
        this.stripHtmlTags(item.seQesitm)
      ].filter(Boolean).join(" ");
      const interactions = this.stripHtmlTags(item.intrcQesitm) || "다른 약물·음식과 함께 복용 시 전문가와 상의하십시오.";

      const sources =
        typeof buildDrugSources === "function"
          ? buildDrugSources(itemName.split("(")[0], itemSeq)
          : {
              eYak: "https://nedrug.mfds.go.kr/searchEasyDrug",
              nedrug: "https://nedrug.mfds.go.kr/searchDrug",
              drugInfo: `https://www.druginfo.co.kr/search/search_result.aspx?product=${encodeURIComponent(itemName)}`,
              healthKr: `https://www.health.kr/searchDrug/search_total_result.asp?search_word=${encodeURIComponent(itemName)}`
            };

      return {
        id: `mfds-${itemSeq || Date.now()}`,
        itemSeq,
        itemName,
        entpName: item.entpName || "식약처 등록 제약사",
        category: "식약처 e약은요 실시간 조회",
        type: "의약품안전나라 공공데이터",
        ingredients: "상세 성분은 의약품안전나라·드럭인포 원문 참조",
        appearance: "",
        collectDate: new Date().toISOString().slice(0, 10),
        isLiveMfdsData: true,
        sources,
        officialDoc: {
          efficacy,
          dosage,
          precautions: precautions || "제품 첨부문서 및 의약품안전나라 주의사항을 확인하세요.",
          interactions
        },
        easyExplanation: {
          summary: `${itemName}에 대한 식품의약품안전처 e약은요 공식 정보입니다.`,
          keyPoints: efficacy
            .split(/[.!?]\s+/)
            .map(s => s.trim())
            .filter(Boolean)
            .slice(0, 3),
          usageSummary: dosage,
          crucialWarning: precautions
            ? `🚨 주의: ${precautions.slice(0, 180)}${precautions.length > 180 ? "..." : ""}`
            : "🚨 주의: 복용 전 의사·약사의 복약지도를 확인하세요."
        }
      };
    } catch (err) {
      console.warn("식약처 e약은요 공공 API 조회 실패 (로컬/AI 모드로 진행):", err.message);
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * 의약품 정보 분석 및 쉬운 설명 생성 (RAG 파이프라인)
   * @param {Object} input - { medicineName, queryText, medicineObj, isCustomText }
   * @returns {Promise<Object>} 구조화된 분석 결과
   */
  async analyzeAndSimplify(input) {
    const { medicineName, queryText, medicineObj, isCustomText = false } = input;

    // 1단계: RAG 검색 (식약처·드럭인포 기반 데이터베이스 및 실시간 공공 API 조회)
    // 주의: 약품명·별칭·성분명만으로 정밀 매칭하며, 효능 문구('감기', '통증')로 엉뚱한 약물(예: 타이레놀)이 매칭되지 않도록 방지
    let contextMedicine = medicineObj || null;

    if (!contextMedicine && !isCustomText && medicineName) {
      if (typeof findMedicinesInText === "function") {
        const textMatches = findMedicinesInText(medicineName);
        if (textMatches.length > 0) {
          contextMedicine = textMatches[0];
        }
      }
      if (!contextMedicine && typeof searchMedicineByNameOnly === "function") {
        const results = searchMedicineByNameOnly(medicineName);
        if (results.length > 0) {
          contextMedicine = results[0];
        }
      }
    }

    // 로컬 DB에 없으면 식약처 공공 API 조회 시도 (키가 등록된 경우)
    if (!contextMedicine && !isCustomText && medicineName && this.hasMfdsApiKey()) {
      contextMedicine = await this.fetchFromMfdsApi(medicineName);
    }

    // 로컬 DB 및 식약처 API에서 찾지 못한 미등록 약품인 경우, 위키백과 의약품 개요 실시간 조회 시도 (API 키 불필요)
    let wikiReference = null;
    if (!contextMedicine && !isCustomText && medicineName) {
      wikiReference = await this.fetchWikipediaDrugSummary(medicineName);
    }

    // 2단계: 실제 Gemini API 키가 있는 경우 딥러닝 생성 수행
    if (this.hasApiKey()) {
      try {
        const aiResult = await this.callGeminiAPI(medicineName, queryText, contextMedicine, wikiReference);
        const labelPrefix = contextMedicine?.isLiveMfdsData
          ? `식약처 공공API + Google 딥러닝 (${this.modelName})`
          : `Google 딥러닝 모델 (${this.modelName}) 실시간 생성`;

        return {
          sourceType: "GEMINI_LIVE_AI",
          isLiveModel: true,
          modelLabel: labelPrefix,
          medicine: contextMedicine,
          ...aiResult
        };
      } catch (err) {
        console.warn("Gemini API 호출 실패, 로컬 RAG 모드로 전환합니다:", err);
        const fallback = this.generateLocalRAG(medicineName, queryText, contextMedicine, isCustomText, wikiReference);
        return {
          sourceType: "LOCAL_FALLBACK_ON_ERROR",
          isLiveModel: false,
          modelLabel: "로컬 RAG 지식 기반 엔진 (API 통신 장애로 자동 전환됨)",
          apiError: err.message,
          medicine: contextMedicine,
          ...fallback
        };
      }
    }

    // 3단계: API 키가 없는 경우 - 정밀 로컬 RAG 및 성분·규칙·실시간 백과 엔진 활용
    const localResult = this.generateLocalRAG(medicineName, queryText, contextMedicine, isCustomText, wikiReference);
    return {
      sourceType: contextMedicine?.isLiveMfdsData ? "MFDS_LIVE_LOCAL" : (wikiReference ? "WIKI_PLUS_LOCAL_RAG" : "LOCAL_RAG_FREE"),
      isLiveModel: Boolean(contextMedicine?.isLiveMfdsData || wikiReference),
      modelLabel: contextMedicine?.isLiveMfdsData
        ? "식약처 e약은요 공식 API 실시간 연동"
        : (wikiReference
            ? "실시간 의약품 백과 + 로컬 RAG 성분 분석"
            : "로컬 RAG 공식 지식베이스 기반 설명 (Gemini API 키 미등록)"),
      medicine: contextMedicine,
      ...localResult
    };
  }

  /**
   * 한국어 위키백과 REST/MediaWiki CORS API를 통한 미등록 약물 개요 실시간 조회 (API 키 불필요)
   */
  async fetchWikipediaDrugSummary(drugName) {
    if (!drugName || typeof drugName !== "string") return null;

    const cleanCore =
      typeof stripFormulationSuffix === "function"
        ? stripFormulationSuffix(drugName).replace(/\(.*?\)/g, "").trim()
        : drugName.split("(")[0].trim();

    if (!cleanCore || cleanCore.length < 2) return null;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const searchUrl =
        `https://ko.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanCore)}` +
        `&srlimit=3&format=json&origin=*`;
      const res = await fetch(searchUrl, { signal: controller.signal });
      if (!res.ok) return null;

      const data = await res.json();
      const hits = data?.query?.search;
      if (!Array.isArray(hits) || hits.length === 0) return null;

      const medRegex = /의약품|약물|치료제|항생제|진통제|소염제|항히스타민|억제제|차단제|연고|시럽|정제|캡슐|성분|투여|복용|약학|질환/;
      const matchedHit = hits.find(h =>
        medRegex.test(h.snippet || "") ||
        (h.title && cleanCore.includes(h.title)) ||
        (h.title && h.title.includes(cleanCore))
      );
      if (!matchedHit) return null;

      const summaryUrl =
        `https://ko.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(matchedHit.title)}`;
      const sumRes = await fetch(summaryUrl, { signal: controller.signal });
      if (!sumRes.ok) return null;

      const sumData = await sumRes.json();
      const extract = (sumData?.extract || "").trim();
      if (!extract || !medRegex.test(extract)) return null;

      return {
        title: sumData.title || matchedHit.title,
        extract,
        url: sumData?.content_urls?.desktop?.page || `https://ko.wikipedia.org/wiki/${encodeURIComponent(matchedHit.title)}`
      };
    } catch (_err) {
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Google Gemini API 실시간 호출 (유효 모델 자동 폴백 포함)
   */
  async callGeminiAPI(medicineName, queryText, contextMedicine, wikiReference = null) {
    // RAG 컨텍스트 준비
    let ragContext = "";
    if (contextMedicine) {
      ragContext = `
[식품의약품안전처·의약품안전나라·드럭인포 참고 공식 정보]
- 의약품명: ${contextMedicine.itemName}
- 주성분: ${contextMedicine.ingredients}
- 효능·효과 원문: ${contextMedicine.officialDoc.efficacy}
- 용법·용량 원문: ${contextMedicine.officialDoc.dosage}
- 사용상 주의사항: ${contextMedicine.officialDoc.precautions}
- 약물 상호작용: ${contextMedicine.officialDoc.interactions}
- 공식 출처: ${contextMedicine.sources?.eYak || ""}
`;
    } else if (wikiReference) {
      ragContext = `
[참고 의학 백과 개요]
- 항목명: ${wikiReference.title}
- 요약: ${wikiReference.extract}
`;
    }

    const systemPrompt = `
당신은 대한민국 식품의약품안전처(의약품안전나라) 및 드럭인포 공식 자료에 기반하여 의약품 정보를 일반인, 어르신이 이해하기 쉬운 우리말로 해설해 주는 전문 AI 메디컬 커뮤니케이터입니다.

[엄격한 의료 안전 및 윤리 원칙 - 반드시 준수]
1. 원문 또는 공인된 의약품 허가사항에 없는 효능·효과를 임의로 지어내지 마십시오 (환각 엄격 금지).
2. '복용량(용법용량)'과 '복용 시간'은 절대 임의로 줄이거나 늘려서 제안하지 말고, 공식 원문이 있으면 수치를 있는 그대로 명확히 전달하며, 공식 원문이 제공되지 않은 미등록 약품인 경우 일반적인 성인 표준 기준을 안내하되 "정확한 용량은 처방전 및 약사의 지시에 따르십시오"를 반드시 명시하십시오.
3. 개인의 질병 상태나 체질을 진단하거나 특정 약물 사용을 추천하지 마십시오.
4. "이 설명은 참고용이며, 실제 복용 및 처방은 반드시 의사 또는 약사와 상담하십시오"라는 취지를 분명히 하십시오.
5. 전문 의학 용어(예: 비스테로이드성 소염진통제, 상기도감염, 소양증 등)는 일상적인 쉬운 표현으로 쉽게 풀어서 설명하십시오.

[출력 형식]
반드시 다음 JSON 형식으로만 응답하십시오 (마크다운 백틱 없이 순수 JSON):
{
  "summary": "1~2문장의 가장 쉽고 명쾌한 약의 핵심 요약",
  "keyEffects": ["쉬운 효능 설명 1", "쉬운 효능 설명 2", "쉬운 효능 설명 3"],
  "safeDosage": "원문에 기반한 왜곡 없는 쉬운 복용법 안내",
  "warnings": ["핵심 주의사항 1", "핵심 주의사항 2"],
  "termsExplained": [
    {"term": "원문 전문용어", "meaning": "쉬운 일상어 풀이"}
  ]
}
`;

    const userPrompt = `
[사용자 입력 및 요청]
- 의약품명 또는 주제: ${medicineName || (contextMedicine ? contextMedicine.itemName : "사용자 입력 내용")}
- 원문 또는 증상/OCR 텍스트: ${queryText || (contextMedicine ? contextMedicine.officialDoc.efficacy : "정보 없음")}
${ragContext}

위의 공식 자료와 사용자 입력을 분석하여 지정된 JSON 형식으로 알기 쉽게 변환해 주세요.
`;

    const requestBody = {
      contents: [
        {
          role: "user",
          parts: [{ text: systemPrompt + "\n\n" + userPrompt }]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        topP: 0.8,
        maxOutputTokens: 1400
      }
    };

    let lastError = null;

    for (const candidateModel of this.fallbackModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:generateContent?key=${this.apiKey}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (response.status === 404) {
          lastError = new Error(`모델(${candidateModel})을 찾을 수 없습니다.`);
          continue;
        }

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(`Gemini API 통신 오류 (${response.status}): ${errJson.error?.message || response.statusText}`);
        }

        this.modelName = candidateModel;
        const data = await response.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

        const cleanedText = candidateText.replace(/```json/gi, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleanedText);

        return {
          summary: parsed.summary,
          keyEffects: parsed.keyEffects || [],
          safeDosage: parsed.safeDosage || (contextMedicine ? contextMedicine.officialDoc.dosage : "처방전 및 약사의 지시에 따르십시오."),
          warnings: parsed.warnings || [],
          termsExplained: parsed.termsExplained || []
        };
      } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === "AbortError") {
          throw new Error("AI 응답 시간 초과: 30초 후 요청을 종료했습니다.");
        }
        lastError = error;
        if (!String(error.message).includes("404")) {
          throw error;
        }
      }
    }

    throw lastError || new Error("Gemini API 호출에 실패했습니다.");
  }

  /**
   * 로컬 RAG 및 규칙 기반 쉬운 설명 생성 (API 키가 없거나 통신 실패 시)
   * 원문 보존 + 실제 식약처 e약은요 데이터 + 성분/접미사 지식베이스 + 실시간 백과 결합
   */
  generateLocalRAG(medicineName, queryText, contextMedicine, isCustomText = false, wikiReference = null) {
    if (contextMedicine) {
      const easy = contextMedicine.easyExplanation;
      const official = contextMedicine.officialDoc;

      const combinedText = `${official.efficacy} ${official.dosage} ${official.precautions}`;
      const foundTerms = this.extractDictionaryTerms(combinedText);

      const keyEffects = Array.isArray(easy.keyPoints) && easy.keyPoints.length > 0
        ? easy.keyPoints
        : [simplifySentenceRuleBased(official.efficacy)];

      const firstPrecautionSentence = official.precautions
        ? official.precautions.split(".")[0] + "."
        : "";

      const warnings = [easy.crucialWarning];
      if (firstPrecautionSentence && firstPrecautionSentence.length > 5) {
        warnings.push("원문 주의사항: " + simplifySentenceRuleBased(firstPrecautionSentence));
      }

      return {
        summary: easy.summary,
        keyEffects,
        safeDosage: `${easy.usageSummary} (공식 허가 원문: ${official.dosage})`,
        warnings: warnings.filter(Boolean),
        termsExplained: foundTerms.slice(0, 8),
        externalSources: contextMedicine.sources
      };
    }

    const cleanName = (medicineName || "").trim();
    const textToProcess = (queryText || cleanName || "").trim();
    const foundTerms = this.extractDictionaryTerms(
      `${textToProcess} ${wikiReference ? wikiReference.extract : ""}`
    );

    // 성분/약효군 지식베이스 및 INN 접미사 추론 매칭 시도
    const ingredientGuide =
      typeof findIngredientGuide === "function"
        ? findIngredientGuide(`${cleanName} ${wikiReference ? wikiReference.extract : ""}`)
        : null;

    const searchKeyword =
      typeof stripFormulationSuffix === "function" && cleanName
        ? (stripFormulationSuffix(cleanName) || cleanName)
        : cleanName;

    const externalSources =
      typeof buildDrugSources === "function" && searchKeyword
        ? buildDrugSources(searchKeyword)
        : null;

    if (wikiReference) {
      const sentences = wikiReference.extract
        .split(/(?<=[.!?])\s+/)
        .map(s => s.trim())
        .filter(Boolean);

      const effects = [
        ...sentences.slice(0, 2),
        ...(ingredientGuide ? ingredientGuide.keyPoints.slice(0, 2) : [])
      ];

      return {
        summary: `'${cleanName || wikiReference.title}'에 대한 실시간 참고 정보입니다. ${sentences[0] || ""}`,
        keyEffects: effects.length > 0 ? effects : [wikiReference.extract],
        safeDosage: ingredientGuide
          ? ingredientGuide.safeDosage
          : "정확한 1회 복용량과 시간은 제품 설명서, 약봉투 복약지도 또는 의약품안전나라·드럭인포 원문을 꼭 확인하세요.",
        warnings: [
          ingredientGuide
            ? ingredientGuide.warning
            : "🚨 안내: 온라인 의약 백과 및 성분 정보를 참고한 요약입니다. 정확한 허가사항과 복용법은 아래 의약품안전나라·드럭인포에서 확인하시기 바랍니다."
        ],
        termsExplained: foundTerms.slice(0, 8),
        externalSources
      };
    }

    if (ingredientGuide) {
      return {
        summary: `'${cleanName || "검색된 약물"}'은(는) [${ingredientGuide.className}]에 해당하는 의약품으로 파악됩니다. ${ingredientGuide.summary}`,
        keyEffects: ingredientGuide.keyPoints,
        safeDosage: ingredientGuide.safeDosage,
        warnings: [
          ingredientGuide.warning,
          "공식 전체 허가사항은 아래 의약품안전나라 및 드럭인포 바로가기를 통해 정확히 확인하시기 바랍니다."
        ],
        termsExplained: foundTerms,
        externalSources
      };
    }

    // 자유 문장(설명서 문장 직접 입력)인 경우 규칙 기반 단순화 수행
    if (isCustomText || textToProcess.length > 45) {
      const simplifiedText = simplifySentenceRuleBased(textToProcess);
      const sentences = simplifiedText
        .split(/(?<=[.!?])\s+/)
        .map(s => s.trim())
        .filter(Boolean);

      return {
        summary: "입력하신 의약품 설명 문장을 이해하기 쉬운 우리말로 정리했습니다.",
        keyEffects: sentences.length > 0
          ? sentences.slice(0, 4)
          : [simplifiedText],
        safeDosage: "원문에 명시된 용법·용량을 반드시 지키시고, 절대 임의로 양을 늘리거나 줄이지 마세요.",
        warnings: [
          "🚨 안내: 입력하신 원문 텍스트를 기반으로 정리한 내용입니다. 정확한 약품별 주의사항은 의사·약사 또는 의약품안전나라·드럭인포에서 확인하세요."
        ],
        termsExplained: foundTerms,
        externalSources
      };
    }

    // DB에 없는 단품 약물명을 검색했으나 성분도 미일치인 경우
    return {
      summary: `'${cleanName}'은(는) 현재 내장된 다빈도 DB에 직접 등록되어 있지 않은 약품입니다.`,
      keyEffects: [
        "의약품안전나라(식약처) 또는 드럭인포 공식 검색을 통해 정확한 허가사항과 성분을 바로 조회하실 수 있습니다.",
        "약품의 설명서 문장을 복사해 '설명서 문장 직접 입력' 탭에 붙여넣으시면 어려운 전문 용어를 쉽게 풀어드립니다.",
        "상단 'AI 연동 설정'에서 Gemini API 키 또는 식약처 e약은요 공공데이터 API 키를 등록하시면 더 많은 약물을 실시간으로 설명해 드립니다."
      ],
      safeDosage: "제품 포장의 용법·용량 또는 병원·약국에서 안내받은 복약지도를 그대로 지켜 복용하세요.",
      warnings: [
        "🚨 안내: 정확한 효능·부작용 확인을 위해 아래 의약품안전나라·드럭인포 공식 조회 링크를 확인하거나 약사에게 문의하세요."
      ],
      termsExplained: foundTerms,
      externalSources
    };
  }

  /**
   * 텍스트 내 전문용어 사전 매칭 추출
   */
  extractDictionaryTerms(text) {
    if (!text || typeof MEDICAL_TERMS_DICTIONARY === "undefined") return [];
    const foundTerms = [];
    Object.keys(MEDICAL_TERMS_DICTIONARY).forEach(term => {
      if (text.includes(term)) {
        foundTerms.push({
          term: term,
          meaning: MEDICAL_TERMS_DICTIONARY[term].simple,
          detail: MEDICAL_TERMS_DICTIONARY[term].detail,
          category: MEDICAL_TERMS_DICTIONARY[term].category
        });
      }
    });
    return foundTerms;
  }
}

// 브라우저 전역 노출
if (typeof window !== "undefined") {
  window.AIService = new AIService();
}
