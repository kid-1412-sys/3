/**
 * 모두의 약설명 - OCR 엔진
 * 한국어 + 영어 인식
 * 다중 의약품 매칭, 오타 보정(오매칭 방지 가드 포함), 미등록 약품명 추출 지원
 */

class OCREngineClass {
  constructor() {
    this.worker = null;
    this.workerPromise = null;
    this.progressCallback = null;
  }

  // OCR 엔진 초기화
  async initWorker(onProgress) {
    if (onProgress) {
      this.progressCallback = onProgress;
    }

    if (this.worker) return this.worker;

    if (!this.workerPromise) {
      this.workerPromise = (async () => {
        if (
          typeof Tesseract === "undefined" ||
          typeof Tesseract.createWorker !== "function"
        ) {
          throw new Error(
            "Tesseract.js 라이브러리를 불러오지 못했습니다."
          );
        }

        const worker = await Tesseract.createWorker(
          "kor+eng",
          1,
          {
            logger: (message) => {
              if (typeof this.progressCallback === "function") {
                this.progressCallback(message);
              }
            }
          }
        );

        this.worker = worker;
        return worker;
      })().catch((error) => {
        this.worker = null;
        this.workerPromise = null;
        throw error;
      });
    }

    return await this.workerPromise;
  }

  // 이미지 불러오기
  async loadImage(source) {
    if (source instanceof HTMLCanvasElement) {
      return source;
    }

    if (
      source instanceof HTMLImageElement &&
      source.complete &&
      source.naturalWidth > 0
    ) {
      return source;
    }

    const image =
      source instanceof HTMLImageElement
        ? source
        : new Image();

    image.decoding = "async";

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => {
        reject(new Error("이미지를 불러오지 못했습니다."));
      };

      if (!(source instanceof HTMLImageElement)) {
        image.src = source;
      }
    });

    return image;
  }

  // 이미지 전처리 (해상도 보정 + 그레이스케일 + 자동 명암 대비 향상)
  async preprocessImage(source) {
    const image = await this.loadImage(source);

    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;

    if (!width || !height) {
      throw new Error("이미지 크기를 확인할 수 없습니다.");
    }

    const scale = Math.min(
      2.2,
      2000 / Math.max(width, height)
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("이미지를 처리할 수 없습니다.");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const imageData = context.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    const pixels = imageData.data;
    const grays = new Uint8Array(pixels.length / 4);

    let minG = 255;
    let maxG = 0;

    for (let i = 0, j = 0; i < pixels.length; i += 4, j++) {
      const gray = Math.round(
        0.299 * pixels[i] +
        0.587 * pixels[i + 1] +
        0.114 * pixels[i + 2]
      );
      grays[j] = gray;
      if (gray < minG) minG = gray;
      if (gray > maxG) maxG = gray;
    }

    const range = Math.max(1, maxG - minG);

    for (let i = 0, j = 0; i < pixels.length; i += 4, j++) {
      const normalized = ((grays[j] - minG) / range) * 255;
      const value = Math.max(
        0,
        Math.min(255, Math.round((normalized - 128) * 1.3 + 128))
      );

      pixels[i] = value;
      pixels[i + 1] = value;
      pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
  }

  // OCR 인식
  async recognize(source, onProgress) {
    this.progressCallback = onProgress || null;

    try {
      const worker = await this.initWorker(onProgress);

      const processedImage =
        await this.preprocessImage(source);

      const result = await worker.recognize(processedImage);

      const text = (result.data.text || "").trim();
      const lines = result.data.lines
        ? result.data.lines
            .map(line => line.text.trim())
            .filter(Boolean)
        : text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

      return {
        rawText: text,
        confidence: result.data.confidence ?? 0,
        lines,
        parsedMedicines: this.extractMedicineCandidates(text),
        detectedDrugLines: this.extractDrugNameLines(text)
      };

    } catch (error) {
      console.error("OCR 인식 실패:", error);
      throw error;

    } finally {
      this.progressCallback = null;
    }
  }

  /**
   * 자주 발생하는 OCR 한글/영숫자 오인식 보정
   */
  normalizeOcrArtifacts(text) {
    if (!text) return "";
    return text
      .replace(/캡슬|캡술|캡슐/g, "캡슐")
      .replace(/연잘|연질/g, "연질")
      .replace(/서방점|서방정/g, "서방정")
      .replace(/현락액|현탁액/g, "현탁액")
      .replace(/밀리그람|밀리그램|밀리크람|밀리크램/g, "mg")
      .replace(/그람|그램/g, "g")
      .replace(/이지엔[bB6]/g, "이지엔6")
      .replace(/타이레늘/g, "타이레놀");
  }

  /**
   * 2-gram Dice 유사도 계산 (OCR 오타 보정용)
   */
  calcBigramSimilarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;

    const getBigrams = (str) => {
      const set = new Map();
      for (let i = 0; i < str.length - 1; i++) {
        const bg = str.slice(i, i + 2);
        set.set(bg, (set.get(bg) || 0) + 1);
      }
      return set;
    };

    const bigramsA = getBigrams(a);
    const bigramsB = getBigrams(b);
    let intersection = 0;

    for (const [bg, countA] of bigramsA.entries()) {
      const countB = bigramsB.get(bg) || 0;
      intersection += Math.min(countA, countB);
    }

    return (2 * intersection) / ((a.length - 1) + (b.length - 1));
  }

  /**
   * 의약품 데이터베이스와 비교 (정확 매칭 + 엄격한 오타 보정 매칭)
   * 숫자·단위(500, mg)·제형명(연고, 시럽, 정)만으로 타이레놀 등이 오매칭되는 현상 방지
   */
  extractMedicineCandidates(text) {
    if (!text || typeof MEDICINE_DATABASE === "undefined") {
      return [];
    }

    const cleanedText = this.normalizeOcrArtifacts(text);

    // 1단계: medicine-db.js의 정확한 다중 후보 추출기 사용
    const exactMatches =
      typeof findMedicinesInText === "function"
        ? findMedicinesInText(cleanedText)
        : [];

    if (exactMatches.length > 0) {
      return exactMatches;
    }

    // 2단계: OCR 오타로 완전 일치하지 않는 경우, 핵심 약품명 토큰에 대해서만 엄격한 유사도 보정 매칭
    const lines = cleanedText
      .split(/[\r\n,;]+/)
      .map(l => l.trim())
      .filter(l => l.length >= 2);

    const fuzzyHits = [];
    const normFunc =
      typeof normalizeMedicineText === "function"
        ? normalizeMedicineText
        : (s) => s.toLowerCase().replace(/\s+/g, "");
    const stripFunc =
      typeof stripFormulationSuffix === "function"
        ? stripFormulationSuffix
        : (s) => s.split("(")[0].trim();
    const isGenericStop =
      typeof isNonDrugGenericToken === "function"
        ? isNonDrugGenericToken
        : (t) => !t || t.length < 2 || /^\d+(mg|g|ml|%)?$/i.test(t);

    for (const line of lines) {
      // 번호/단위 제거 후 핵심 약품명 추출
      const cleanLine = line
        .replace(/^[0-9]+[.)\]]\s*/, "")
        .replace(/\b\d+(?:\.\d+)?\s*(?:mg|g|ml|mcg|%)\b/gi, "")
        .trim();

      const strippedLineCore = normFunc(stripFunc(cleanLine));
      const tokens = cleanLine
        .split(/\s+/)
        .map(tok => normFunc(stripFunc(tok)))
        .filter(t => t.length >= 3 && !isGenericStop(t));

      const targets = [strippedLineCore, ...tokens]
        .filter((t, idx, arr) => t && t.length >= 3 && !isGenericStop(t) && arr.indexOf(t) === idx);

      if (targets.length === 0) continue;

      let bestMed = null;
      let bestSim = 0;

      for (const medicine of MEDICINE_DATABASE) {
        const rawCandidates = [
          stripFunc(medicine.itemName),
          ...(medicine.aliases || []).map(a => stripFunc(a))
        ];

        for (const cand of rawCandidates) {
          const normCand = normFunc(cand);
          if (normCand.length < 3 || isGenericStop(normCand)) continue;

          for (const target of targets) {
            if (target === normCand) {
              if (0.98 > bestSim) {
                bestSim = 0.98;
                bestMed = medicine;
              }
            } else if (target.includes(normCand) && normCand.length >= 3) {
              if (0.90 > bestSim) {
                bestSim = 0.90;
                bestMed = medicine;
              }
            } else if (normCand.includes(target) && target.length >= Math.max(3, Math.ceil(normCand.length * 0.78))) {
              if (0.85 > bestSim) {
                bestSim = 0.85;
                bestMed = medicine;
              }
            } else if (Math.abs(target.length - normCand.length) <= 2) {
              const sim = this.calcBigramSimilarity(target, normCand);
              if (sim >= 0.78 && sim > bestSim) {
                bestSim = sim;
                bestMed = medicine;
              }
            }
          }
        }
      }

      if (bestMed && !fuzzyHits.some(m => m.id === bestMed.id)) {
        fuzzyHits.push(bestMed);
      }
    }

    return fuzzyHits;
  }

  /**
   * DB에 미등록된 약품이라도 처방전/약봉투 줄에서 실제 의약품명 후보를 추출
   */
  extractDrugNameLines(text) {
    if (!text || typeof text !== "string") return [];

    const ignorePattern = /처\s*방\s*전|환자\s*보관용|발행일자|교부일자|조제일자|병원|의원|약국|의사|약사|조제|용법|용량|주의사항|의약품\s*명칭|설명서|확인하세요|주민등록|보험|총투약|복약지도|복약안내|보관방법|유효기간|제조번호|^\d+\s*일\s*\d+\s*회|식후\s*\d*분?\s*복용|식전\s*복용|취침\s*전\s*복용/i;
    const drugHintPattern = /(?:[가-힣A-Za-z0-9]{2,})(?:정|캡슐|캡슬|서방정|장용정|구강붕해정|시럽|현탁액|내복액|연고|크림|겔|패치|플라스타|점안액|분무제|트로키|과립)(?:\s|\d|\(|$)|\d+(?:\.\d+)?\s*(?:mg|g|ml|mcg|밀리그람|밀리그램)/i;

    const lines = text
      .split(/\r?\n/)
      .map(line => line.replace(/^[0-9]+[.)\]]\s*/, "").trim())
      .filter(line => {
        if (line.length < 2) return false;
        if (ignorePattern.test(line)) return false;
        // 순수 용량·복용 횟수 줄 제외
        if (/^(?:1회|1일|매\s*\d+시간|\d+정|\d+캡슐|\d+포)/.test(line)) return false;
        return true;
      });

    const prioritized = lines.filter(line => drugHintPattern.test(line));
    return prioritized.length > 0 ? prioritized : lines.slice(0, 3);
  }

  // OCR 엔진 종료
  async terminate() {
    if (this.worker) {
      await this.worker.terminate();
    }

    this.worker = null;
    this.workerPromise = null;
    this.progressCallback = null;
  }
}

// 전역 객체 등록
if (typeof window !== "undefined") {
  window.OCREngine = new OCREngineClass();
}
