/**
 * AI 의약품 정보 쉬운 설명 서비스 - 딥러닝 생성형 AI 및 RAG 파이프라인 엔진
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
   * 식약처/약학정보원 효능 텍스트를 내장 DB의 7대 표준 분류 체계로 자동 매핑
   */
  inferCategoryFromEfficacy(efficacyText = "", itemName = "") {
    const combined = `${itemName} ${efficacyText}`;
    if (/해열|진통|소염|두통|치통|관절염|근육통|생리통|월경통/.test(combined)) {
      return "1. 해열 · 진통 · 소염제";
    }
    if (/감기|기침|가래|진해|거담|기관지|인후염|편도염|호흡기/.test(combined)) {
      return "2. 감기약 · 기침 · 호흡기 · 인후염";
    }
    if (/위산|속쓰림|위염|위궤양|식도염|소화불량|설사|변비|정장|지사|제산|간질환/.test(combined)) {
      return "3. 소화기 · 위장 · 정장제 · 지사제 · 변비 · 간장약";
    }
    if (/알레르기|비염|콧물|재채기|두드러기|항히스타민|천식/.test(combined)) {
      return "4. 알레르기 · 비염 · 항히스타민제 · 비강스프레이";
    }
    if (/세균|감염|항생|바이러스|대상포진|독감|인플루엔자|진균|무좀/.test(combined)) {
      return "5. 항생제 · 항바이러스제 · 항진균제";
    }
    if (/고혈압|혈압|고지혈증|콜레스테롤|당뇨|혈당|혈전|항응고|근이완|전립선|탈모|갑상선|통풍/.test(combined)) {
      return "6. 만성질환 (혈압 · 고지혈증 · 당뇨 · 혈전 · 근이완 · 신경 · 비뇨 · 갑상선)";
    }
    if (/연고|크림|피부|습진|상처|구내염|점안|인공눈물|결막염|파스|플라스타|비타민/.test(combined)) {
      return "7. 피부외용제 · 안과 · 구강 · 파스 · 비타민";
    }
    return "의약품안전나라 · 약학정보원 공식 조회 품목";
  }

  /**
   * 식약처 e약은요 및 의약품안전나라 전체 허가정보 공공데이터 API 실시간 조회
   */
  async fetchFromMfdsApi(drugName) {
    if (!this.hasMfdsApiKey() || !drugName) return null;

    const cleanName = drugName.split("(")[0].trim();
    if (cleanName.length < 2) return null;

    const rawKey = this.mfdsApiKey;
    const encodedKey = rawKey.includes("%") ? rawKey : encodeURIComponent(rawKey);

    // 1차: 식약처 e약은요(일반인 쉬운 설명 데이터) 조회
    const easyUrl =
      `https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList` +
      `?serviceKey=${encodedKey}&type=json&pageNo=1&numOfRows=5&itemName=${encodeURIComponent(cleanName)}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(easyUrl, { signal: controller.signal });
      if (response.ok) {
        const data = await response.json();
        const items = data?.body?.items;
        if (Array.isArray(items) && items.length > 0) {
          return this.mapMfdsEasyItemToDbFormat(items[0], cleanName);
        }
      }

      // 2차: e약은요에 없는 전문의약품 전체 허가목록(DrugPrdtPrmsnInfoService05) 조회
      const prmsnUrl =
        `https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService05/getDrugPrdtPrmsnDtlInq04` +
        `?serviceKey=${encodedKey}&type=json&pageNo=1&numOfRows=5&item_name=${encodeURIComponent(cleanName)}`;

      const prmsnRes = await fetch(prmsnUrl, { signal: controller.signal });
      if (prmsnRes.ok) {
        const prmsnData = await prmsnRes.json();
        const prmsnItems = prmsnData?.body?.items;
        if (Array.isArray(prmsnItems) && prmsnItems.length > 0) {
          return this.mapMfdsPermitItemToDbFormat(prmsnItems[0], cleanName);
        }
      }

      return null;
    } catch (err) {
      console.warn("식약처 공공 API 조회 실패:", err.message);
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * e약은요 API 응답을 medicine-db.js 표준 스키마로 변환
   */
  mapMfdsEasyItemToDbFormat(item, fallbackName) {
    const itemName = item.itemName || fallbackName;
    const itemSeq = item.itemSeq || "";
    const efficacy = this.stripHtmlTags(item.efcyQesitm) || "공식 효능·효과 정보 확인 필요";
    const dosage = this.stripHtmlTags(item.useMethodQesitm) || "의사·약사 지시 및 제품 설명서 기준 복용";
    const precautions = [
      this.stripHtmlTags(item.atpnWarnQesitm),
      this.stripHtmlTags(item.atpnQesitm),
      this.stripHtmlTags(item.seQesitm)
    ].filter(Boolean).join(" ");
    const interactions = this.stripHtmlTags(item.intrcQesitm) || "다른 약물·음식과 함께 복용 시 전문가와 상의하십시오.";
    const category = this.inferCategoryFromEfficacy(efficacy, itemName);

    const sources = typeof buildDrugSources === "function"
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
      category,
      type: "식약처 e약은요 실시간 연동",
      ingredients: "상세 성분은 의약품안전나라·약학정보원 원문 참조",
      appearance: "",
      collectDate: new Date().toISOString().slice(0, 10),
      isLiveMfdsData: true,
      sources,
      officialDoc: { efficacy, dosage, precautions: precautions || "의약품안전나라 주의사항을 확인하세요.", interactions },
      easyExplanation: {
        summary: `${itemName}에 대한 식품의약품안전처 e약은요 공식 정보입니다.`,
        keyPoints: efficacy.split(/[.!?]\s+/).map(s => s.trim()).filter(Boolean).slice(0, 3),
        usageSummary: dosage,
        crucialWarning: precautions
          ? `🚨 주의: ${precautions.slice(0, 180)}${precautions.length > 180 ? "..." : ""}`
          : "🚨 주의: 복용 전 의사·약사의 복약지도를 확인하세요."
      }
    };
  }

  /**
   * 의약품안전나라 전체 허가상세 API 응답을 medicine-db.js 표준 스키마로 변환
   */
  mapMfdsPermitItemToDbFormat(item, fallbackName) {
    const itemName = item.ITEM_NAME || fallbackName;
    const itemSeq = item.ITEM_SEQ || "";
    const efficacy = this.stripHtmlTags(item.EE_DOC_DATA) || "의약품안전나라 효능·효과 원문 참조";
    const dosage = this.stripHtmlTags(item.UD_DOC_DATA) || "의사·약사 처방 지시 및 용법·용량 원문 참조";
    const precautions = this.stripHtmlTags(item.NB_DOC_DATA) || "의약품안전나라 사용상 주의사항 원문 참조";
    const ingredients = this.stripHtmlTags(item.MAIN_ITEM_INGR || item.MATERIAL_NAME) || "상세 성분 원문 참조";
    const category = this.inferCategoryFromEfficacy(efficacy, itemName);

    const sources = typeof buildDrugSources === "function"
      ? buildDrugSources(itemName.split("(")[0], itemSeq)
      : {
          eYak: "https://nedrug.mfds.go.kr/searchEasyDrug",
          nedrug: "https://nedrug.mfds.go.kr/searchDrug",
          drugInfo: `https://www.druginfo.co.kr/search/search_result.aspx?product=${encodeURIComponent(itemName)}`,
          healthKr: `https://www.health.kr/searchDrug/search_total_result.asp?search_word=${encodeURIComponent(itemName)}`
        };

    return {
      id: `nedrug-${itemSeq || Date.now()}`,
      itemSeq,
      itemName,
      entpName: item.ENTP_NAME || "식약처 허가 제약사",
      category,
      type: item.ETC_OTC_CODE || "의약품안전나라 전체 DB 조회",
      ingredients,
      appearance: item.CHART || "",
      collectDate: new Date().toISOString().slice(0, 10),
      isLiveMfdsData: true,
      sources,
      officialDoc: {
        efficacy,
        dosage,
        precautions,
        interactions: "약물 상호작용 상세 내용은 의약품안전나라 및 약학정보원 링크를 확인하십시오."
      },
      easyExplanation: {
        summary: `${itemName}의 의약품안전나라 공식 허가 정보입니다.`,
        keyPoints: [simplifySentenceRuleBased(efficacy.slice(0, 220))],
        usageSummary: simplifySentenceRuleBased(dosage.slice(0, 220)),
        crucialWarning: `🚨 주의: ${simplifySentenceRuleBased(precautions.slice(0, 180))}`
      }
    };
  }

  /**
   * 의약품 정보 분석 및 쉬운 설명 생성 (RAG 파이프라인)
   */
  async analyzeAndSimplify(input) {
    const { medicineName, queryText, medicineObj, isCustomText = false } = input;
    let contextMedicine = medicineObj || null;

    // 1단계: 내장 DB 정밀 검색
    if (!contextMedicine && !isCustomText && medicineName) {
      if (typeof findMedicinesInText === "function") {
        const textMatches = findMedicinesInText(medicineName);
        if (textMatches.length > 0) contextMedicine = textMatches[0];
      }
      if (!contextMedicine && typeof searchMedicineByNameOnly === "function") {
        const results = searchMedicineByNameOnly(medicineName);
        if (results.length > 0) contextMedicine = results[0];
      }
    }

    // 2단계: 내장 DB에 없는 경우 식약처 e약은요 및 의약품안전나라 전체 API 조회
    if (!contextMedicine && !isCustomText && medicineName && this.hasMfdsApiKey()) {
      contextMedicine = await this.fetchFromMfdsApi(medicineName);
    }

    // 3단계: Gemini API 키가 등록된 경우 실시간 AI 생성
    if (this.hasApiKey()) {
      try {
        const aiResult = await this.callGeminiAPI(medicineName, queryText, contextMedicine);
        return {
          sourceType: "GEMINI_LIVE_AI",
          isLiveModel: true,
          isUnregistered: !contextMedicine && !isCustomText,
          modelLabel: contextMedicine
            ? `식약처 공식DB + Google 딥러닝 (${this.modelName})`
            : `미등록 약물 안내 + AI 보조 (${this.modelName})`,
          medicine: contextMedicine,
          ...aiResult
        };
      } catch (err) {
        console.warn("Gemini API 호출 실패, 로컬 RAG 모드로 전환:", err);
        const fallback = this.generateLocalRAG(medicineName, queryText, contextMedicine, isCustomText);
        return {
          sourceType: "LOCAL_FALLBACK_ON_ERROR",
          isLiveModel: false,
          modelLabel: "로컬 RAG 지식 기반 엔진",
          apiError: err.message,
          medicine: contextMedicine,
          ...fallback
        };
      }
    }

    // 4단계: API 키 미등록 시 로컬 RAG 및 미등록 약물 명확 안내 반환
    const localResult = this.generateLocalRAG(medicineName, queryText, contextMedicine, isCustomText);
    return {
      sourceType: contextMedicine?.isLiveMfdsData ? "MFDS_LIVE_LOCAL" : (localResult.isUnregistered ? "UNREGISTERED_MEDICINE" : "LOCAL_RAG_FREE"),
      isLiveModel: Boolean(contextMedicine?.isLiveMfdsData),
      modelLabel: contextMedicine?.isLiveMfdsData
        ? "식약처·의약품안전나라 전체 DB 실시간 연동"
        : (localResult.isUnregistered ? "미등록 의약품 안내" : "로컬 RAG 공식 지식베이스"),
      medicine: contextMedicine,
      ...localResult
    };
  }

  async callGeminiAPI(medicineName, queryText, contextMedicine) {
    const cleanName = (medicineName || "").trim();
    const searchKeyword = typeof stripFormulationSuffix === "function" && cleanName
      ? (stripFormulationSuffix(cleanName) || cleanName)
      : cleanName;
    const externalSources = typeof buildDrugSources === "function" && searchKeyword
      ? buildDrugSources(searchKeyword)
      : null;

    let ragContext = "";
    if (contextMedicine) {
      ragContext = `
[식품의약품안전처·의약품안전나라·약학정보원 공식 정보]
- 의약품명: ${contextMedicine.itemName}
- 분류: ${contextMedicine.category}
- 주성분: ${contextMedicine.ingredients}
- 효능·효과 원문: ${contextMedicine.officialDoc.efficacy}
- 용법·용량 원문: ${contextMedicine.officialDoc.dosage}
- 사용상 주의사항: ${contextMedicine.officialDoc.precautions}
`;
    } else {
      ragContext = `
[중요 안내: 내장 DB 및 공식 API에 등록되지 않은 약물]
사용자가 입력한 '${cleanName}'은(는) 현재 내장된 데이터베이스에 등록되지 않은 약물입니다.
summary 첫 문장에 반드시 "아직 등록되지 않은 데이터입니다. 의약품안전나라, 약학정보원 등 다른 공식 자료들을 참고해주십시오."라는 문구를 포함하고, 절대 없는 효능이나 용량을 지어내지 마십시오.
`;
    }

    const systemPrompt = `
당신은 대한민국 식품의약품안전처(의약품안전나라) 및 약학정보원 공식 자료에 기반하여 의약품 정보를 쉽게 해설하는 AI 메디컬 커뮤니케이터입니다.
원문에 없는 효능·용량을 지어내지 마십시오.
반드시 다음 순수 JSON 형식으로만 응답하십시오:
{
  "summary": "핵심 요약 (미등록 약물인 경우 '아직 등록되지 않은 데이터입니다. 다른 자료들을 참고해주십시오.' 문구 필수 포함)",
  "keyEffects": ["설명 1", "설명 2"],
  "safeDosage": "복용 안내",
  "warnings": ["주의사항 1"],
  "termsExplained": [{"term": "용어", "meaning": "쉬운 뜻"}]
}
`;

    const userPrompt = `의약품명: ${cleanName}\n입력 내용: ${queryText || cleanName}\n${ragContext}`;
    const requestBody = {
      contents: [{ role: "user", parts: [{ text: systemPrompt + "\n\n" + userPrompt }] }],
      generationConfig: { temperature: 0.2, topP: 0.8, maxOutputTokens: 1400 }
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
          throw new Error(`Gemini API 오류 (${response.status}): ${errJson.error?.message || response.statusText}`);
        }

        this.modelName = candidateModel;
        const data = await response.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const parsed = JSON.parse(candidateText.replace(/```json/gi, "").replace(/```/g, "").trim());

        return {
          summary: parsed.summary,
          keyEffects: parsed.keyEffects || [],
          safeDosage: parsed.safeDosage || "처방전 및 약사의 복약지도를 따르십시오.",
          warnings: parsed.warnings || [],
          termsExplained: parsed.termsExplained || [],
          externalSources: contextMedicine?.sources || externalSources
        };
      } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === "AbortError") throw new Error("AI 응답 시간 초과");
        lastError = error;
        if (!String(error.message).includes("404")) throw error;
      }
    }
    throw lastError || new Error("Gemini API 호출 실패");
  }

  /**
   * 로컬 RAG 생성 (내장 DB 미등록 약물 시 명확한 미등록 고지 문구 출력)
   */
  generateLocalRAG(medicineName, queryText, contextMedicine, isCustomText = false) {
    if (contextMedicine) {
      const easy = contextMedicine.easyExplanation;
      const official = contextMedicine.officialDoc;
      const foundTerms = this.extractDictionaryTerms(`${official.efficacy} ${official.dosage} ${official.precautions}`);

      return {
        isUnregistered: false,
        summary: easy.summary,
        keyEffects: Array.isArray(easy.keyPoints) && easy.keyPoints.length > 0
          ? easy.keyPoints
          : [simplifySentenceRuleBased(official.efficacy)],
        safeDosage: `${easy.usageSummary} (공식 허가 원문: ${official.dosage})`,
        warnings: [easy.crucialWarning].filter(Boolean),
        termsExplained: foundTerms.slice(0, 8),
        externalSources: contextMedicine.sources
      };
    }

    const cleanName = (medicineName || "").trim();
    const textToProcess = (queryText || cleanName || "").trim();
    const foundTerms = this.extractDictionaryTerms(textToProcess);

    if (isCustomText || textToProcess.length > 45) {
      const simplifiedText = simplifySentenceRuleBased(textToProcess);
      const sentences = simplifiedText.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
      return {
        isUnregistered: false,
        summary: "입력하신 의약품 설명 문장을 이해하기 쉬운 우리말로 정리했습니다.",
        keyEffects: sentences.length > 0 ? sentences.slice(0, 4) : [simplifiedText],
        safeDosage: "원문에 명시된 용법·용량을 반드시 지키시고, 임의로 양을 조절하지 마세요.",
        warnings: ["🚨 안내: 입력하신 원문 텍스트를 기반으로 정리한 내용입니다. 정확한 정보는 의약품안전나라·약학정보원을 참고해 주십시오."],
        termsExplained: foundTerms,
        externalSources: null
      };
    }

    const searchKeyword = typeof stripFormulationSuffix === "function" && cleanName
      ? (stripFormulationSuffix(cleanName) || cleanName)
      : cleanName;
    const externalSources = typeof buildDrugSources === "function" && searchKeyword
      ? buildDrugSources(searchKeyword)
      : null;

    // 내장 DB에 없는 약물이 입력되었을 때 요청하신 안내 문구 반환
    return {
      isUnregistered: true,
      summary: `'${cleanName}'은(는) 아직 등록되지 않은 데이터입니다. 의약품안전나라, 약학정보원 등 다른 자료들을 참고해주십시오.`,
      keyEffects: [
        "현재 프로그램에 내장된 기본 데이터베이스에는 아직 등록되지 않은 약물입니다.",
        "아래 [공식 상세 조회]의 의약품안전나라(식약처), 약학정보원, 드럭인포 바로가기 버튼을 누르시면 해당 약품의 전체 허가 정보를 바로 확인하실 수 있습니다.",
        "상단 [AI 연동 설정]에서 식약처 공공데이터 API 키를 등록하시면 식약처에 허가된 전체 의약품 정보를 실시간으로 불러와 분류·설명해 드립니다."
      ],
      safeDosage: "아직 등록되지 않은 데이터입니다. 정확한 복용량과 복용 시간은 병원·약국의 복약지도서나 의약품안전나라·약학정보원 자료를 참고해주십시오.",
      warnings: [
        "🚨 안내: 아직 등록되지 않은 데이터입니다. 임의로 복용하지 마시고 의약품안전나라·약학정보원·드럭인포 등 공식 자료를 참고하거나 의사·약사에게 문의해주십시오."
      ],
      termsExplained: foundTerms,
      externalSources
    };
  }

  extractDictionaryTerms(text) {
    if (!text || typeof MEDICAL_TERMS_DICTIONARY === "undefined") return [];
    const foundTerms = [];
    Object.keys(MEDICAL_TERMS_DICTIONARY).forEach(term => {
      if (text.includes(term)) {
        foundTerms.push({
          term,
          meaning: MEDICAL_TERMS_DICTIONARY[term].simple,
          detail: MEDICAL_TERMS_DICTIONARY[term].detail,
          category: MEDICAL_TERMS_DICTIONARY[term].category
        });
      }
    });
    return foundTerms;
  }
}

if (typeof window !== "undefined") {
  window.AIService = new AIService();
}
