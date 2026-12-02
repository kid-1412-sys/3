/**
 * AI 의약품 정보 쉬운 설명 서비스 - 의학 전문 용어 사전 및 변환 규칙
 * 출처: 식품의약품안전처 e약은요, 의약품안전나라, 드럭인포, 국립국어원 의학용어 순화어, 약학정보원
 * 최종 갱신일: 2026-11-16
 */

const MEDICAL_TERMS_DICTIONARY = {
  // 1. 질환 및 증상 관련 용어
  "해열": { simple: "열을 내림", category: "효능", detail: "높아진 체온을 정상 체온으로 낮추는 작용" },
  "진통": { simple: "통증을 가라앉힘", category: "효능", detail: "아픈 느낌이나 쑤시는 통증을 덜어주는 작용" },
  "소염": { simple: "염증을 가라앉힘", category: "효능", detail: "붓고 붉어지며 열이 나는 염증 반응을 억제하는 작용" },
  "항염": { simple: "염증에 대항함", category: "효능", detail: "몸에 생긴 염증을 줄이고 가라앉히는 효과" },
  "진경": { simple: "경련을 멈춤", category: "효능", detail: "위장이나 근육의 경련성 통증을 가라앉히는 작용" },
  "거담": { simple: "가래를 삭임", category: "효능", detail: "목에 낀 가래를 묽게 만들어 쉽게 뱉어내도록 돕는 작용" },
  "진해": { simple: "기침을 멎게 함", category: "효능", detail: "기침 중추를 진정시켜 기침을 줄여주는 작용" },
  "소양증": { simple: "가려움증", category: "증상", detail: "피부를 긁고 싶어지는 불쾌한 감각" },
  "소양감": { simple: "가려운 느낌", category: "증상", detail: "피부가 가렵고 긁고 싶은 느낌" },
  "상기도감염": { simple: "감기(코, 목의 감염)", category: "질환", detail: "코, 인두, 후두 등 숨쉬는 위쪽 길에 생긴 바이러스나 세균 감염" },
  "비염": { simple: "코염증(콧물, 코막힘)", category: "질환", detail: "코 안쪽 점막에 염증이 생겨 콧물, 재채기가 나는 질환" },
  "부비동염": { simple: "축농증(코 주위 뼈 속 염증)", category: "질환", detail: "코 주변 빈 공간(부비동)에 염증이 생겨 누런 콧물과 코막힘이 생기는 질환" },
  "인후통": { simple: "목 통증", category: "증상", detail: "침이나 음식을 삼킬 때 목구멍이 따갑고 아픈 증상" },
  "인후염": { simple: "목 안쪽 염증", category: "질환", detail: "목 안쪽 점막에 염증이 생겨 따갑고 아픈 질환" },
  "편도염": { simple: "목구멍 편도선 염증", category: "질환", detail: "목 안쪽 양옆의 편도에 세균·바이러스가 감염되어 붓고 열이 나는 질환" },
  "중이염": { simple: "귀 안쪽 염증", category: "질환", detail: "고막 안쪽(중이)에 염증이 생겨 귀가 아프거나 먹먹해지는 질환" },
  "기관지염": { simple: "기관지 염증", category: "질환", detail: "폐로 공기가 드나드는 통로에 염증이 생겨 기침과 가래가 나는 질환" },
  "폐렴": { simple: "폐의 염증", category: "질환", detail: "폐 조직에 세균이나 바이러스 감염으로 염증이 생겨 고열과 기침이 나는 질환" },
  "방광염": { simple: "오줌보(방광) 염증", category: "질환", detail: "세균 감염으로 소변 볼 때 따갑고 자주 마려운 질환" },
  "비충혈": { simple: "코막힘", category: "증상", detail: "코 안쪽 혈관이 부풀어올라 숨길이 막히는 증상" },
  "발적": { simple: "피부가 붉어짐", category: "증상", detail: "혈액이 몰려 피부나 점막이 빨갛게 변하는 현상" },
  "홍반": { simple: "붉은 반점", category: "증상", detail: "피부에 생기는 붉은 색깔의 반점" },
  "두드러기": { simple: "피부가 붉게 부풀어 오르며 가려운 증상", category: "증상", detail: "알레르기 등으로 피부가 일시적으로 부풀고 몹시 가려운 반응" },
  "발진": { simple: "피부에 붉은 점이나 물집이 돋음", category: "증상", detail: "약물이나 감염 반응으로 피부 표면에 돋아나는 변화" },
  "부종": { simple: "몸이 붓는 현상", category: "증상", detail: "체내 수분이 한곳에 고여 부풀어 오르는 증상" },
  "소화불량": { simple: "소화가 잘 안 됨", category: "증상", detail: "음식물이 잘 내려가지 않고 더부룩하거나 답답한 상태" },
  "고창": { simple: "배에 가스가 참", category: "증상", detail: "위장관에 가스가 가득 차 배가 팽팽해지는 느낌" },
  "복부팽만감": { simple: "배가 빵빵하게 부푼 느낌", category: "증상", detail: "위나 장에 가스가 차서 더부룩한 느낌" },
  "위부팽만감": { simple: "윗배가 더부룩하게 부푼 느낌", category: "증상", detail: "명치나 윗배 부위가 답답하고 꽉 찬 느낌" },
  "오심": { simple: "메스꺼움(구역질 날 것 같은 느낌)", category: "증상", detail: "토할 것 같이 속이 울렁거리는 불쾌한 느낌" },
  "구토": { simple: "토함", category: "증상", detail: "위의 내용물이 입 밖으로 튀어나오는 현상" },
  "설사": { simple: "묽은 변을 자주 봄", category: "증상", detail: "장 운동이 빨라지거나 수분 흡수가 안 되어 물 같은 변이 나오는 증상" },
  "변비": { simple: "대변을 보기 힘듦", category: "증상", detail: "배변 횟수가 줄고 변이 딱딱하게 굳어 나오기 어려운 상태" },
  "현기증": { simple: "어지럼증", category: "증상", detail: "주위가 빙빙 돌거나 중심을 잡기 힘든 어지러운 느낌" },
  "권태감": { simple: "온몸이 나른하고 피곤함", category: "증상", detail: "몸에 기운이 없고 축 처지며 피로한 상태" },
  "무기력": { simple: "기운이 없음", category: "증상", detail: "스스로 움직이거나 활동할 힘과 의욕이 없는 상태" },
  "졸음": { simple: "잠이 옴", category: "부작용", detail: "머리가 멍해지고 잠이 쏟아지는 현상" },
  "불면": { simple: "잠을 잘 못 이룸", category: "부작용", detail: "밤에 잠들기 어렵거나 자주 깨는 수면 장애" },
  "빈맥": { simple: "심장이 빠르게 뜀", category: "증상", detail: "심장 박동 수가 정상(분당 60~100회)보다 비정상적으로 빠른 상태" },
  "서맥": { simple: "심장이 느리게 뜀", category: "증상", detail: "심장 박동 수가 분당 60회 미만으로 너무 느린 상태" },
  "저혈압": { simple: "혈압이 정상보다 낮음", category: "질환", detail: "수축기 혈압이 90mmHg 미만으로 떨어져 어지러울 수 있는 상태" },
  "기립성 저혈압": { simple: "갑자기 일어설 때 혈압이 떨어져 어지러움", category: "부작용", detail: "앉아있거나 누워있다가 일어날 때 순간적으로 눈앞이 캄캄해지고 어지러운 현상" },
  "고혈압": { simple: "혈압이 정상보다 높음", category: "질환", detail: "혈관 벽에 가해지는 압력이 지속적으로 높은 상태" },
  "고지혈증": { simple: "혈액 속 기름기(콜레스테롤·중성지방)가 높음", category: "질환", detail: "혈관에 지방 성분이 많아져 혈관이 좁아질 위험이 있는 상태" },
  "이상지질혈증": { simple: "혈액 속 콜레스테롤 수치가 비정상임", category: "질환", detail: "나쁜 콜레스테롤(LDL)이나 중성지방이 높거나 좋은 콜레스테롤(HDL)이 낮은 상태" },
  "당뇨병": { simple: "혈당(피 속 당분)이 높게 유지되는 질환", category: "질환", detail: "인슐린 부족 또는 기능 저하로 혈당 조절이 잘 되지 않는 만성 질환" },
  "저혈당": { simple: "혈당이 너무 낮아진 위험 상태", category: "부작용", detail: "식은땀, 손떨림, 어지러움, 심하면 의식 저하가 오는 응급 상황" },
  "협심증": { simple: "심장 혈관이 좁아져 가슴이 조이고 아픈 병", category: "질환", detail: "심장 근육에 혈액 공급이 부족해 가슴 통증이 나타나는 질환" },
  "위궤양": { simple: "위 안쪽 벽이 헐고 패인 상처", category: "질환", detail: "위산 등에 의해 위 점막이 손상되어 속쓰림과 통증이 생기는 질환" },
  "십이지장궤양": { simple: "위 바로 아래 장 벽이 헌 상처", category: "질환", detail: "공복 시 속쓰림이 심해지는 소화기 궤양 질환" },
  "소화성궤양": { simple: "위나 십이지장 벽이 헐어 패인 병", category: "질환", detail: "위산에 의해 위장 점막이 깎여 궤양이 생긴 상태" },
  "역류성식도염": { simple: "위산이 목 쪽으로 거꾸로 올라와 식도가 따가운 병", category: "질환", detail: "신물 올라옴, 가슴 쓰림, 목 이물감을 유발하는 질환" },
  "위식도역류질환": { simple: "위산이 식도로 역류해 생기는 질환", category: "질환", detail: "식도 괄약근이 약해져 위 내용물이 식도로 올라오는 병" },
  "구내염": { simple: "입안이 헐고 염증이 생김", category: "질환", detail: "입안 점막이나 혀에 하얗게 궤양이나 염증이 생겨 따가운 증상" },
  "결막염": { simple: "눈 흰자위 점막의 염증", category: "질환", detail: "눈이 충혈되고 눈곱·가려움이 생기는 안과 질환" },
  "녹내장": { simple: "눈 안의 압력이 높아 시신경이 손상되는 병", category: "질환", detail: "일부 감기약·비염약 복용 시 안압이 올라 악화될 수 있어 주의가 필요한 질환" },
  "전립선비대증": { simple: "전립선이 커져 소변 줄기가 약해지는 병", category: "질환", detail: "항히스타민·코막힘 약 복용 시 소변이 안 나올 수 있어 주의해야 하는 질환" },
  "관절통": { simple: "관절이 쑤시고 아픔", category: "증상", detail: "무릎, 손가락 등 뼈마디 연결 부위의 통증" },
  "근육통": { simple: "근육이 뻐근하고 아픔", category: "증상", detail: "몸의 근육 부위가 당기거나 쑤시는 통증" },
  "신경통": { simple: "신경을 따라 찌릿하게 아픔", category: "증상", detail: "특정 신경 부위를 따라 찌르거나 찌릿하게 오는 통증" },
  "치통": { simple: "이(치아) 아픔", category: "증상", detail: "충치나 잇몸 염증 등으로 이가 쑤시는 통증" },
  "월경통": { simple: "생리통", category: "증상", detail: "생리 기간 전후로 아랫배나 허리가 아픈 증상" },
  "월경곤란증": { simple: "생리통 및 생리 시 불쾌 증상", category: "증상", detail: "생리 기간 중 아랫배 통증, 요통, 메스꺼움 등이 동반되는 증상" },
  "요통": { simple: "허리 통증", category: "증상", detail: "허리 부위가 결리거나 아픈 통증" },
  "골관절염": { simple: "퇴행성 관절염(연골이 닳아 생기는 관절염)", category: "질환", detail: "관절 연골이 닳아 붓고 아픈 만성 관절 질환" },
  "류마티스관절염": { simple: "면역 이상으로 관절이 붓고 아픈 병", category: "질환", detail: "여러 관절에 염증이 반복되어 통증과 뻣뻣함이 생기는 질환" },
  "통풍": { simple: "요산이 쌓여 발가락·관절이 심하게 붓고 아픈 병", category: "질환", detail: "혈액 내 요산 결정이 관절에 쌓여 극심한 통증을 유발하는 질환" },
  "습진": { simple: "피부가 가렵고 붉어지며 진물·각질이 생기는 피부염", category: "질환", detail: "외부 자극이나 알레르기로 피부에 염증이 생긴 상태" },
  "모낭염": { simple: "털구멍(모낭)에 세균이 감염된 염증", category: "질환", detail: "피부 털구멍 주변이 붉게 붓고 고름이 잡히는 피부 질환" },
  "농피증": { simple: "고름이 생기는 세균성 피부 감염", category: "질환", detail: "피부 표면에 세균이 번식해 진물이나 고름이 생기는 상태" },

  // 2. 약효군 및 성분 용어
  "비스테로이드성 소염진통제": { simple: "염증과 통증을 잡는 약(NSAIDs)", category: "약효군", detail: "스테로이드 성분 없이 염증을 줄이고 열과 통증을 완화하는 약" },
  "아세트아미노펜": { simple: "해열진통 성분(타이레놀 주성분)", category: "성분", detail: "위장에 부담이 적으나 과량 또는 음주 시 간에 무리가 갈 수 있는 해열진통 성분" },
  "이부프로펜": { simple: "열·통증·염증을 줄이는 소염진통 성분", category: "성분", detail: "붓기와 염증을 가라앉히지만 위장장애가 생길 수 있어 식후 복용이 권장되는 성분" },
  "덱시부프로펜": { simple: "이부프로펜에서 약효 성분만 정제한 소염진통제", category: "성분", detail: "적은 용량으로도 빠른 소염진통 효과를 내는 성분" },
  "나프록센": { simple: "약효가 오래가는 소염진통 성분", category: "성분", detail: "반나절가량 오래 지속되지만 위장 자극에 주의해야 하는 성분" },
  "항히스타민제": { simple: "알레르기·콧물 완화제", category: "약효군", detail: "알레르기를 일으키는 히스타민 작용을 막아 콧물, 가려움, 재채기를 가라앉히는 약" },
  "진정작용": { simple: "마음을 차분하게 하거나 졸리게 함", category: "작용", detail: "신경을 가라앉혀 긴장을 풀거나 졸음을 유발하는 작용" },
  "제산제": { simple: "위산을 중화하는 약", category: "약효군", detail: "위산이 과다할 때 산도를 낮추어 속쓰림을 줄여주는 약" },
  "프로톤펌프억제제": { simple: "위산 분비를 강하게 줄여주는 약(PPI)", category: "약효군", detail: "위에서 위산이 만들어지는 마지막 단계를 차단해 역류성식도염·위궤양을 치료하는 약" },
  "항생제": { simple: "세균을 죽이거나 억제하는 약", category: "약효군", detail: "박테리아(세균) 감염을 치료하는 약 (처방받은 기간을 끝까지 지켜야 내성을 막음)" },
  "항진균제": { simple: "곰팡이균을 죽이는 약", category: "약효군", detail: "무좀이나 칸디다 등 진균(곰팡이) 감염을 치료하는 약" },
  "이뇨제": { simple: "소변을 잘 나오게 하는 약", category: "약효군", detail: "몸속 나트륨과 수분을 소변으로 배출시켜 부종을 빼고 혈압을 낮추는 약" },
  "정장제": { simple: "장 건강을 돕는 유익균 약", category: "약효군", detail: "장내 유익균을 보충해 설사나 변비를 개선하는 약" },
  "지사제": { simple: "설사를 멈추게 하는 약", category: "약효군", detail: "장운동을 진정시키거나 장내 독소를 흡착해 설사를 멎게 하는 약" },
  "완하제": { simple: "변비를 풀어 대변을 잘 나오게 하는 약", category: "약효군", detail: "장을 자극하거나 대변을 부드럽게 만들어 배변을 돕는 약" },
  "점막보호제": { simple: "위벽을 감싸 보호하는 약", category: "약효군", detail: "위산이나 자극성 물질로부터 위 점막을 보호해주는 약" },
  "소화효소제": { simple: "음식물 분해를 돕는 약", category: "약효군", detail: "탄수화물, 단백질, 지방을 분해하여 소화를 촉진하는 소화액 보충제" },
  "진해거담제": { simple: "기침을 멎게 하고 가래를 삭이는 약", category: "약효군", detail: "기침과 가래 증상을 함께 완화해 호흡을 편하게 해주는 약" },
  "기관지확장제": { simple: "숨길을 넓혀주는 약", category: "약효군", detail: "좁아진 기관지 근육을 이완시켜 숨쉬기 편하게 해주는 약" },
  "근이완제": { simple: "뭉치고 뻣뻣한 근육을 풀어주는 약", category: "약효군", detail: "근육 경련과 긴장을 완화해 담 결림이나 허리 통증을 줄여주는 약" },
  "스테로이드": { simple: "강력하게 염증과 알레르기를 가라앉히는 성분", category: "성분", detail: "피부염이나 심한 염증에 효과적이지만 장기·과다 사용 시 부작용에 주의해야 함" },
  "항혈소판제": { simple: "피가 뭉쳐 혈전(피떡)이 생기는 것을 막는 약", category: "약효군", detail: "혈관이 막히지 않도록 혈액 응고를 예방해 심뇌혈관 질환을 막는 약" },
  "항응고제": { simple: "혈액이 굳지 않도록 묽게 유지하는 약", category: "약효군", detail: "혈전 예방에 쓰이지만 멍이나 출혈 위험에 주의해야 하는 약" },
  "혈압강하제": { simple: "높은 혈압을 낮춰주는 약", category: "약효군", detail: "혈관을 넓히거나 심장 부담을 줄여 혈압을 정상 범위로 유지하는 약" },
  "스타틴": { simple: "간에서 콜레스테롤 생성을 줄이는 고지혈증 약", category: "약효군", detail: "혈중 나쁜 콜레스테롤을 낮춰 동맥경화와 심혈관 질환을 예방하는 약" },

  // 3. 제형, 복용 및 주의사항 관련 용어
  "서방정": { simple: "약 성분이 천천히 오래 나오도록 만든 알약", category: "제형", detail: "약효가 오래가도록 특수 설계되어 있으므로 절대 쪼개거나 갈아 드시면 안 됩니다" },
  "장용정": { simple: "위에서 녹지 않고 장에서 녹도록 코팅한 알약", category: "제형", detail: "위 자극을 막기 위해 특수 코팅되어 있어 씹거나 부수지 말고 통째로 삼켜야 합니다" },
  "연질캡슐": { simple: "액체 성분을 부드러운 젤리 막으로 감싼 캡슐", category: "제형", detail: "체내 흡수가 빠르며 씹지 말고 물과 함께 삼켜야 합니다" },
  "현탁액": { simple: "약 입자가 액체 속에 고루 퍼져 있는 물약", category: "제형", detail: "성분이 가라앉을 수 있으므로 먹기 전에 충분히 흔들어 드셔야 합니다" },
  "트로키": { simple: "입안에서 녹여 먹는 사탕 모양 알약", category: "제형", detail: "삼키거나 깨물어 먹지 말고 입안에서 천천히 녹여 먹어야 목에 잘 듣습니다" },
  "플라스타": { simple: "피부에 붙이는 파스 형태 약", category: "제형", detail: "상처나 습진이 없는 부위에만 붙이고 오래 붙여 피부 발진이 생기면 떼어야 합니다" },
  "금기": { simple: "절대 복용하거나 사용해서는 안 됨", category: "주의사항", detail: "특정 환자나 상황에서 치명적인 위험이 있어 절대 써서는 안 되는 조건" },
  "투여": { simple: "약을 먹거나 주사함", category: "복용법", detail: "약을 몸 안으로 들어가게 하는 모든 행위" },
  "경구 투여": { simple: "입으로 먹음", category: "복용법", detail: "알약이나 시럽을 입으로 삼켜 복용하는 방법" },
  "경구투여": { simple: "입으로 먹음", category: "복용법", detail: "알약이나 시럽을 입으로 삼켜 복용하는 방법" },
  "외용제": { simple: "피부나 겉에 바르는 약", category: "제형", detail: "먹지 않고 피부, 눈, 귀 등 겉면에 바르거나 뿌리는 약" },
  "점안": { simple: "눈에 약을 넣음", category: "복용법", detail: "안약을 눈에 한두 방울 떨어뜨려 넣는 것" },
  "식후 즉시": { simple: "밥 먹고 바로", category: "복용시간", detail: "식사 후 5분 이내에 복용 (위장 장애를 줄이기 위함)" },
  "식간": { simple: "식사와 식사 사이(공복)", category: "복용시간", detail: "식후 2시간 정도 지나 위가 비어있을 때 복용" },
  "식간 복용": { simple: "식사와 식사 사이(공복)에 먹음", category: "복용시간", detail: "식후 2시간 정도 지나 위가 비어있을 때 복용" },
  "취침 전": { simple: "자기 전", category: "복용시간", detail: "잠자리에 들기 30분~1시간 전에 복용" },
  "과민반응": { simple: "알레르기 반응", category: "부작용", detail: "몸의 면역계가 약물에 과도하게 반응하여 두드러기, 가려움, 호흡곤란 등이 생기는 현상" },
  "아나필락시스": { simple: "생명을 위협하는 급성 중증 알레르기", category: "부작용", detail: "호흡곤란, 혈압저하, 얼굴 부종 등이 급격히 오는 응급 상황" },
  "간독성": { simple: "간에 손상을 주는 부작용", category: "부작용", detail: "약물이나 그 대사물질이 간세포를 손상시키는 증상 (술과 함께 복용 시 위험 증가)" },
  "간장애": { simple: "간 기능이 약해지거나 손상된 상태", category: "주의사항", detail: "간염, 간경변 등 간 기능 저하가 있는 상태로 약물 대사가 느려질 수 있음" },
  "신장애": { simple: "콩팥(신장) 기능이 떨어진 상태", category: "주의사항", detail: "콩팥의 노폐물·약물 배출 기능이 떨어져 약이 몸에 쌓일 수 있는 상태" },
  "신부전": { simple: "콩팥(신장) 기능이 크게 떨어진 상태", category: "질환", detail: "약물 배설이 잘 되지 않아 용량 조절이나 복용 금지가 필요한 상태" },
  "신독성": { simple: "콩팥(신장)에 손상을 주는 부작용", category: "부작용", detail: "콩팥 기능이 떨어져 노폐물 배출이 잘 안 되게 하는 부작용" },
  "위장관 출혈": { simple: "위나 장에서 피가 나는 부작용", category: "부작용", detail: "검은색 변을 보거나 속이 심하게 쓰리고 어지러우면 즉시 중단해야 하는 위험 증상" },
  "위장장애": { simple: "속쓰림, 복통, 소화불량", category: "부작용", detail: "위 점막이 자극되어 속이 쓰리거나 아픈 불쾌한 증상" },
  "반동성": { simple: "약을 끊으면 증상이 더 심해짐", category: "주의사항", detail: "약을 장기간 쓰다가 중단했을 때 오히려 원래 증상이 더 악화되는 현상" },
  "내성균": { simple: "항생제가 잘 듣지 않게 변한 세균", category: "주의사항", detail: "항생제를 임의로 중단하거나 오남용하면 세균이 살아남아 약이 안 듣게 되는 현상" },
  "내성": { simple: "약효가 점점 떨어짐", category: "주의사항", detail: "같은 약을 계속 먹다 보면 몸이 익숙해져 더 많은 양을 먹어야 효과가 나타나는 현상" },
  "병용금기": { simple: "함께 먹으면 안 되는 약", category: "주의사항", detail: "두 가지 이상의 약을 같이 먹었을 때 위험한 부작용이 생길 수 있어 금지된 조합" },
  "병용": { simple: "다른 약과 함께 복용함", category: "복용법", detail: "두 가지 이상의 약을 같은 시기에 같이 사용하는 것" },
  "상호작용": { simple: "다른 약이나 음식과의 영향", category: "주의사항", detail: "다른 약이나 음식물과 함께 복용했을 때 약효가 변하거나 부작용이 증가하는 현상" },
  "혈전": { simple: "혈관 속에서 피가 굳은 덩어리(피떡)", category: "증상", detail: "혈관을 막아 심근경색이나 뇌졸중 등을 일으킬 수 있는 혈액 덩어리" },
  "소아": { simple: "만 15세 미만 어린이", category: "대상", detail: "성인과 신체 기능이 달라 약 복용량에 특별한 주의가 필요한 어린이" },
  "고령자": { simple: "만 65세 이상 어르신", category: "대상", detail: "간이나 콩팥 기능이 저하되어 있을 수 있어 복용량 조절이 필요한 어르신" },
  "임부": { simple: "임신 중인 여성(임산부)", category: "대상", detail: "태아에게 약물이 전달될 수 있어 의사 상담이 필수적인 여성" },
  "수유부": { simple: "모유를 먹이는 엄마", category: "대상", detail: "약물이 모유를 통해 아기에게 넘어갈 수 있어 주의가 필요한 산모" }
};

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 텍스트 내의 전문 용어를 찾아 쉬운 툴팁 스팬으로 감싸주는 헬퍼 함수
 */
function highlightMedicalTerms(text) {
  if (!text) return "";
  let result = text;

  // 긴 단어부터 먼저 매칭되도록 정렬 (예: 비스테로이드성 소염진통제 -> 소염진통제 -> 소염)
  const sortedKeys = Object.keys(MEDICAL_TERMS_DICTIONARY).sort((a, b) => b.length - a.length);

  sortedKeys.forEach(term => {
    const info = MEDICAL_TERMS_DICTIONARY[term];
    const escapedTerm = escapeRegExp(term);
    const regex = new RegExp(`(${escapedTerm})(?![^<]*>|[^<>]*<\\/span>)`, "g");
    const safeSimple = (info.simple || "").replace(/"/g, "&quot;");
    const safeDetail = (info.detail || "").replace(/"/g, "&quot;");
    const safeCategory = (info.category || "의약 전문용어").replace(/"/g, "&quot;");
    result = result.replace(
      regex,
      `<span class="medical-term cursor-pointer font-semibold text-primary underline decoration-dotted underline-offset-4 hover:bg-sky-100 hover:text-sky-900 px-1 py-0.5 rounded transition" data-term="$1" data-simple="${safeSimple}" data-desc="${safeDetail}" data-category="${safeCategory}" title="${safeSimple}">$1</span>`
    );
  });

  return result;
}

/**
 * 복잡한 약학 문장을 쉬운 문장으로 변환하는 로컬 규칙 기반 Fallback 엔진
 */
function simplifySentenceRuleBased(text) {
  if (!text) return "";
  let simplified = text;

  // 문장 구조 간소화 규칙
  const simplifications = [
    { from: /단,\s*/g, to: "하지만 " },
    { from: /경구\s*투여한다/g, to: "입으로 삼켜 복용합니다" },
    { from: /투여하지\s*말\s*것/g, to: "절대로 복용하지 마세요" },
    { from: /투여를\s*금한다/g, to: "절대로 복용하지 마세요" },
    { from: /투여할\s*것/g, to: "복용하세요" },
    { from: /복용을\s*중지하고/g, to: "약을 바로 끊고" },
    { from: /복용을\s*즉시\s*중지하고/g, to: "약을 즉시 중단하고" },
    { from: /의사,\s*약사와\s*상의할\s*것/g, to: "의사나 약사에게 진료를 받으세요" },
    { from: /의사\s*또는\s*약사와\s*상의해야\s*한다/g, to: "의사나 약사와 꼭 상담하셔야 합니다" },
    { from: /신중히\s*투여할\s*것/g, to: "조심해서 복용해야 합니다" },
    { from: /다음과\s*같은\s*이상반응이\s*나타날\s*경우/g, to: "이런 부작용이 생기면" },
    { from: /발현될\s*수\s*있으므로/g, to: "나타날 수 있으니" },
    { from: /과량\s*투여\s*시/g, to: "기준치보다 너무 많이 드실 경우" },
    { from: /직사일광을\s*피하고/g, to: "햇빛이 바로 들지 않고" },
    { from: /습기가\s*적은\s*서늘한\s*곳에/g, to: "건조하고 시원한 장소에" },
    { from: /밀폐용기에\s*담아\s*보관한다/g, to: "뚜껑을 꼭 닫아 보관하세요" },
    { from: /병용\s*투여하지\s*말\s*것/g, to: "함께 드시지 마세요" },
    { from: /적절히\s*증감한다/g, to: "상태에 따라 양을 조절합니다" },
    { from: /복용한다\./g, to: "복용합니다." }
  ];

  simplifications.forEach(rule => {
    simplified = simplified.replace(rule.from, rule.to);
  });

  return simplified;
}

// 브라우저 및 모듈 호환성
if (typeof window !== "undefined") {
  window.MEDICAL_TERMS_DICTIONARY = MEDICAL_TERMS_DICTIONARY;
  window.highlightMedicalTerms = highlightMedicalTerms;
  window.simplifySentenceRuleBased = simplifySentenceRuleBased;
}
