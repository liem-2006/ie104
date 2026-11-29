/** @file Lập chỉ mục và chọn nguồn từ dữ liệu UIT Discovery. */
import { readFileSync } from "node:fs";

/** Đọc dữ liệu JSON từ thư mục data/. @param {string} name Tên tệp. @returns {object} Dữ liệu JSON. */
function readData(name) {
  return JSON.parse(readFileSync(new URL("../data/" + name, import.meta.url), "utf8"));
}

/** Bỏ dấu tiếng Việt và đưa về chữ thường để đối chiếu tìm kiếm. @param {string} text Văn bản. @returns {string} Văn bản chuẩn hóa. */
function normalize(text) {
  return String(text || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().trim();
}

/** Chuẩn hóa email tương thích với data.js. @param {string} value Email. @returns {string} Email chuẩn hóa. */
function normalizeEmail(value = "") {
  const email = String(value || "").trim().toLowerCase();
  // Đồng bộ alias cho các liên kết hồ sơ cũ.
  return email === "hunglkt@uit.edu.vn" ? "hunglk@uit.edu.vn" : email;
}

// Lọc hư từ trên văn bản tiếng Việt CÓ DẤU trước khi bỏ dấu để không mất "AI", "Học máy", "Bảo mật", "Đa phương tiện", "Cơ sở dữ liệu".
const ACCENTED_STOP_WORDS = new Set([
  "anh", "bạn", "bao", "biết", "bộ", "cả", "cái", "cần", "cho", "có", "con", "của",
  "đã", "đang", "đây", "để", "đến", "đó", "được", "em", "gì", "giúp", "hay", "hỏi",
  "không", "là", "làm", "một", "nào", "này", "nên", "nhất", "những", "như", "nói",
  "tôi", "trong", "và", "về", "với", "từ", "thì", "nếu", "vậy", "sao", "nhiều",
  "ít", "nữa", "rồi", "vào", "ra", "lên", "xuống", "theo", "tại", "khi", "mà",
]);

/** Tách từ khóa tìm kiếm nhưng vẫn giữ nguyên các thuật ngữ chuyên ngành như AI, học, bảo mật. @param {string} text Văn bản. @returns {Set<string>} Tập từ khóa ASCII. */
function keywords(text) {
  const rawTokens = String(text || "").normalize("NFC").match(/[\p{L}\p{N}]+/gu) || [];
  const result = new Set();
  for (const raw of rawTokens) {
    const lower = raw.toLowerCase();
    // Chỉ loại "ai" viết thường (đại từ nghi vấn); giữ nguyên "AI" viết hoa hoặc ghép như GenAI.
    if (raw === "ai" || ACCENTED_STOP_WORDS.has(lower)) continue;
    const ascii = normalize(lower);
    if (ascii.length >= 2) result.add(ascii);
  }
  return result;
}

/** Bỏ học hàm/học vị và đơn vị trong ngoặc để tìm tên giảng viên tự nhiên hơn. @param {string} name Tên hiển thị. @returns {string} Tên gọn đã chuẩn hóa. */
function cleanLecturerName(name) {
  return normalize(
    String(name || "")
      .replace(/^(?:PGS\.?\s*TS\.?|GS\.?\s*TS\.?|TS\.?|ThS\.?)\s+/i, "")
      .replace(/\s*\([^)]*\)\s*/g, " "),
  );
}

/** Tách mã môn học từ nhãn gợi ý (hỗ trợ cả -, –, — giống data.js). @param {string} subject Nhãn môn học. @returns {string} Mã môn viết thường hoặc rỗng. */
function extractSubjectCode(subject) {
  return String(subject || "").match(/^([a-z0-9]+)\s*[-–—]\s+/i)?.[1].toLowerCase() || "";
}

/** Đọc tên thuộc tính name. @param {object} item Đối tượng nguồn. @returns {string} Tên. */
function getName(item) {
  return item.name;
}

/** Tạo bản ghi chỉ mục kèm từ khóa tiêu đề và từ khóa nội dung mở rộng. @param {object} reference Tham chiếu liên kết. @param {object} facts Dữ kiện gửi Gemini. @param {string[]} [extraTexts=[]] Văn bản phụ để tìm kiếm. @param {string} [alias=""] Bí danh chuẩn hóa. @returns {object} Bản ghi chỉ mục. */
function makeRecord(reference, facts, extraTexts = [], alias = "") {
  const terms = keywords(reference.label);
  const extraTerms = new Set();
  for (const text of extraTexts) {
    for (const token of keywords(text)) {
      if (!terms.has(token)) extraTerms.add(token);
    }
  }
  return {
    reference,
    facts,
    label: normalize(reference.label),
    alias,
    terms,
    extraTerms,
  };
}

/**
 * Trải cây kỹ năng và giữ thứ tự đường dẫn phục vụ nút "Xem trên sơ đồ".
 * @param {object[]} records Danh sách node đầu ra.
 * @param {object[]} nodes Các node cùng cấp.
 * @param {object} topic Tham chiếu chủ đề cha.
 * @param {string} parentPath Đường dẫn cấp trước.
 * @param {string[]} ancestors Tên các nhánh đích phía trên.
 * @returns {void}
 */
function appendNodes(records, nodes, topic, parentPath = "", ancestors = []) {
  for (const [index, node] of nodes.entries()) {
    const path = parentPath ? parentPath + "." + index : String(index);
    const prerequisites = (node.children || []).map(getName);
    const subjects = node.subjects || [];
    records.push(
      makeRecord(
        { ...topic, kind: "node", path, label: node.name },
        {
          ancestors,
          outcome: node.outcome || "",
          subjects,
          prerequisites,
        },
        [node.outcome || "", ...subjects, ...ancestors, topic.label],
      ),
    );
    appendNodes(records, node.children || [], topic, path, [...ancestors, node.name]);
  }
}

/** Rút gọn thông tin node khi gắn vào tổng quan roadmap của chủ đề. @param {object} node Bản ghi node. @returns {object} Tóm tắt node. */
function roadmapSummary(node) {
  return {
    name: node.reference.label,
    prerequisites: node.facts.prerequisites,
    subjects: node.facts.subjects,
  };
}

/** Chuẩn hóa chỉ số nghiên cứu giảng viên (hỗ trợ cả schema research lẫn legacy metrics). @param {object} lecturer Bản ghi giảng viên. @returns {object} Dữ kiện đã lọc. */
function extractLecturerFacts(lecturer, assignedTopics) {
  const researchMetrics = lecturer.research?.metrics || null;
  const legacyMetric = Array.isArray(lecturer.metrics) ? lecturer.metrics[0] : null;
  const metrics = researchMetrics || (legacyMetric ? {
    hIndex: legacyMetric.hIndex,
    citationCount: legacyMetric.citations,
    publicationCount: legacyMetric.publicationCount,
    asOf: legacyMetric.asOf,
  } : undefined);
  const scholarUrl = lecturer.research?.scholarUrl
    || lecturer.researchProfiles?.find(item => /scholar/i.test(item.label || ""))?.url
    || "";
  const orcid = lecturer.research?.orcid || "";
  const profile = lecturer.profile ? {
    affiliation: lecturer.profile.affiliation || "",
    bio: lecturer.profile.bio || "",
    researchAreas: lecturer.profile.researchAreas || [],
  } : undefined;

  return {
    labs: (lecturer.labs || []).map(lab => ({ name: lab.name, url: lab.url })),
    metrics,
    scholarUrl: scholarUrl || undefined,
    orcid: orcid || undefined,
    profile,
    topics: assignedTopics,
  };
}

/**
 * Lập chỉ mục đề tài và kiến thức theo thứ tự nguồn, tạo bảng tra cứu cho các bước sau.
 * @param {object} researchData JSON nghiên cứu.
 * @returns {{records: object[], topicsByEmail: Map<string, object[]>, topicsByCourse: Map<string, object[]>, groupStats: object[], catalogTopics: object[]}} Bản ghi đề tài, catalog và các bảng liên kết.
 */
function indexResearchTopics(researchData) {
  const records = [];
  const topicsByEmail = new Map();
  const topicsByCourse = new Map();
  const groupStats = [];
  const catalogTopics = [];
  for (const { group, topics } of researchData.groups) {
    groupStats.push({ id: group.id, name: group.name, topicCount: topics.length });
    for (const topic of topics) {
      catalogTopics.push({ group: group.name, topic: topic.name, lecturer: topic.lecturer.name });
      const email = normalizeEmail(topic.lecturer.email);
      const reference = { kind: "topic", group: group.id, topic: topic.name, email, label: topic.name };
      const nodes = [];
      appendNodes(nodes, topic.keywords || [], reference);

      // Thu thập môn học và từ khóa nhánh của đề tài để hỗ trợ tìm theo tên môn học hoặc kỹ năng.
      const extraTexts = [group.name, topic.lecturer.name];
      const condensedRoadmap = [];
      for (const node of nodes) {
        extraTexts.push(node.reference.label, ...(node.facts.subjects || []));
        if (condensedRoadmap.length < 18 && (node.facts.subjects.length || node.facts.prerequisites.length)) {
          condensedRoadmap.push(roadmapSummary(node));
        }
        for (const subject of node.facts.subjects || []) {
          const code = extractSubjectCode(subject).toUpperCase();
          if (!code) continue;
          const linked = topicsByCourse.get(code) || [];
          if (!linked.some(item => item.topic === topic.name)) {
            linked.push({ group: group.name, topic: topic.name });
            topicsByCourse.set(code, linked);
          }
        }
      }

      records.push(
        makeRecord(
          reference,
          {
            groupName: group.name,
            lecturer: topic.lecturer.name,
            nodeCount: nodes.length,
            roadmap: condensedRoadmap,
          },
          extraTexts,
          cleanLecturerName(topic.lecturer.name),
        ),
      );
      records.push(...nodes);

      const assignedTopics = topicsByEmail.get(email) || [];
      assignedTopics.push({ group: group.name, topic: topic.name });
      topicsByEmail.set(email, assignedTopics);
    }
  }

  return { records, topicsByEmail, topicsByCourse, groupStats, catalogTopics };
}

/**
 * Bổ sung bản ghi hồ sơ và tạo catalog giảng viên theo thành tích nghiên cứu.
 * @param {object} lecturersData JSON giảng viên.
 * @param {Map<string, object[]>} topicsByEmail Các đề tài đã lập chỉ mục theo email.
 * @param {object[]} records Danh sách được bổ sung bản ghi tại chỗ.
 * @returns {object[]} Catalog giảng viên đã sắp xếp.
 */
function indexLecturers(lecturersData, topicsByEmail, records) {
  const catalogLecturers = [];
  for (const lecturer of lecturersData.lecturers) {
    const email = normalizeEmail(lecturer.email);
    const assignedTopics = topicsByEmail.get(email) || [];
    const facts = extractLecturerFacts(lecturer, assignedTopics);
    const hIndex = facts.metrics?.hIndex ?? null;
    const citations = facts.metrics?.citationCount ?? null;
    const publications = facts.metrics?.publicationCount ?? null;
    catalogLecturers.push({
      name: lecturer.name,
      email,
      labs: (lecturer.labs || []).map(getName),
      hIndex,
      citations,
      publications,
      topicCount: assignedTopics.length,
    });

    const extraTexts = [
      ...(lecturer.labs || []).map(getName),
      ...(lecturer.profile?.researchAreas || []),
      lecturer.profile?.affiliation || "",
      lecturer.profile?.bio || "",
      ...assignedTopics.map(item => `${item.group} ${item.topic}`),
    ];
    records.push(
      makeRecord(
        { kind: "lecturer", email, label: lecturer.name },
        facts,
        extraTexts,
        cleanLecturerName(lecturer.name),
      ),
    );
  }
  // Sắp xếp catalog giảng viên theo chỉ số h-index và trích dẫn giảm dần để Gemini dễ đối chiếu xếp hạng.
  catalogLecturers.sort((a, b) => ((b.hIndex || 0) - (a.hIndex || 0)) || ((b.citations || 0) - (a.citations || 0)));

  return catalogLecturers;
}

/**
 * Bổ sung bản ghi môn học với đề tài liên quan và tạo các nhãn catalog.
 * @param {object[]} coursesData JSON môn học.
 * @param {Map<string, object[]>} topicsByCourse Các đề tài theo mã môn.
 * @param {object[]} records Danh sách được bổ sung bản ghi tại chỗ.
 * @returns {string[]} Nhãn môn học trong catalog.
 */
function indexCourses(coursesData, topicsByCourse, records) {
  const catalogCourses = [];
  for (const course of coursesData) {
    catalogCourses.push(`${course.code}: ${course.name} (${course.knowledgeBlock}, ${course.courseType})`);
    const linkedTopics = topicsByCourse.get(String(course.code || "").toUpperCase()) || [];
    const extraTexts = [
      course.code,
      course.dept,
      course.knowledgeBlock,
      course.courseType,
      ...(course.majors || []),
      course.description || "",
    ];
    records.push(
      makeRecord(
        { kind: "course", code: course.code, label: course.name },
        {
          department: course.dept,
          block: course.knowledgeBlock,
          type: course.courseType,
          majors: course.majors,
          description: String(course.description || "").slice(0, 1200),
          relatedTopics: linkedTopics.slice(0, 5),
        },
        extraTexts,
        normalize(course.code),
      ),
    );
  }

  return catalogCourses;
}

/** Lập chỉ mục từ research-data.json, lecturers.json, courses.json và dựng catalog tổng quan toàn site. @returns {{records: object[], siteCatalog: object}} Chỉ mục chi tiết và catalog gọn. */
function buildIndex() {
  const researchData = readData("research-data.json");
  const lecturersData = readData("lecturers.json");
  const coursesData = readData("courses.json");
  const { records, topicsByEmail, topicsByCourse, groupStats, catalogTopics } = indexResearchTopics(researchData);
  const catalogLecturers = indexLecturers(lecturersData, topicsByEmail, records);
  const catalogCourses = indexCourses(coursesData, topicsByCourse, records);

  // Bản ghi tổng quan danh mục giúp trả lời các câu hỏi thống kê & giới thiệu website UIT Discovery.
  records.push(
    makeRecord(
      { kind: "page", path: "topics/", label: "Tổng quan nhóm nghiên cứu & danh mục UIT Discovery" },
      {
        totalTopics: catalogTopics.length,
        totalLecturers: catalogLecturers.length,
        totalCourses: catalogCourses.length,
        groups: groupStats,
        lecturers: catalogLecturers,
      },
      ["nhóm nghiên cứu", "lĩnh vực", "bao nhiêu đề tài", "tổng số", "thống kê", "danh sách giảng viên", ...groupStats.map(g => g.name)],
    ),
  );

  const aboutInfo = {
    course: "IE104 — Internet và Công nghệ Web (UIT, ĐHQG-HCM)",
    advisor: { name: "ThS. Võ Tấn Khoa", email: "khoavt@uit.edu.vn" },
    team: [
      { role: "Nhóm trưởng", name: "Lê Sỹ Liêm", mssv: "24520951" },
      { role: "Thành viên 1", name: "Vũ Đình Hải", mssv: "24520444" },
      { role: "Thành viên 2", name: "Quách Tuấn Kiệt", mssv: "24520911" },
      { role: "Thành viên 3", name: "Huỳnh Châu Kiệt", mssv: "24520899" },
    ],
    pages: ["Khám phá (đề tài & roadmap)", "Môn học (78 học phần theo 3 tầng kiến thức)", "Giảng viên (16 hồ sơ)", "Về chúng tôi"],
  };

  records.push(
    makeRecord(
      { kind: "page", path: "about.html", label: "Giới thiệu đồ án IE104 — UIT Discovery" },
      aboutInfo,
      ["đồ án", "ie104", "thành viên", "nhóm trưởng", "giảng viên hướng dẫn", "võ tấn khoa", "lê sỹ liêm", "vũ đình hải", "quách tuấn kiệt", "huỳnh châu kiệt", "về chúng tôi"],
    ),
  );

  const siteCatalog = {
    overview: {
      totalGroups: groupStats.length,
      totalTopics: catalogTopics.length,
      totalLecturers: catalogLecturers.length,
      totalCourses: catalogCourses.length,
      about: aboutInfo,
    },
    groups: groupStats,
    lecturers: catalogLecturers,
    topics: catalogTopics,
    courses: catalogCourses,
  };

  return { records, siteCatalog };
}

/** Kiểm tra câu hỏi có khớp chính xác mã môn học trong node hoặc roadmap không. @param {object} facts Dữ kiện bản ghi. @param {Set<string>} words Từ khóa câu hỏi. @returns {number} Điểm khớp mã môn. */
function courseEvidence(facts, words) {
  const subjects = facts.subjects || facts.roadmap?.flatMap(node => node.subjects) || [];
  for (const subject of subjects) {
    const code = extractSubjectCode(subject);
    if (code && words.has(code)) return 55;
  }
  return 0;
}

const { records, siteCatalog } = buildIndex();

/** Trả về bản đồ dữ liệu cô đọng toàn website để Gemini luôn nắm đủ 16 giảng viên, 37 đề tài và 78 môn học. @returns {object} Catalog toàn site. */
export function getSiteCatalog() {
  return siteCatalog;
}

/** Tính điểm thành tích nghiên cứu của giảng viên để xếp hạng chính xác khi gặp câu hỏi so sánh/tổng hợp. @param {object} facts Dữ kiện giảng viên. @returns {number} Điểm thành tích. */
function lecturerResearchScore(facts) {
  const m = facts.metrics;
  if (!m) return 1;
  return 40 + (m.hIndex || 0) * 2 + (m.publicationCount || 0) / 12 + (m.citationCount || 0) / 250;
}

/** Tạo khóa định danh duy nhất cho một tham chiếu để đối chiếu nguồn trước đó. @param {object} ref Tham chiếu. @returns {string} Khóa chuẩn hóa. */
function referenceKey(ref) {
  if (ref.kind === "course") return JSON.stringify(["course", ref.code]);
  if (ref.kind === "lecturer") return JSON.stringify(["lecturer", ref.email]);
  if (ref.kind === "page") return JSON.stringify(["page", ref.path]);
  return JSON.stringify([ref.kind, ref.group, ref.topic, ref.email, ref.path]);
}

/**
 * Chấm điểm mức độ khớp văn bản giữa câu hỏi và bản ghi nguồn.
 * @param {object} record Bản ghi chỉ mục.
 * @param {string} question Câu hỏi đã chuẩn hóa.
 * @param {Set<string>} words Tập từ khóa của câu hỏi.
 * @returns {number} Điểm liên quan văn bản.
 */
function matchScore(record, question, words) {
  const { reference, facts, label, alias, terms, extraTerms } = record;
  if (reference.code && words.has(reference.code.toLowerCase())) return 120;
  if (reference.email && reference.kind === "lecturer" && question.includes(reference.email)) return 120;
  if (alias && alias.length >= 4 && question.includes(alias)) return reference.kind === "lecturer" ? 85 : 58;
  if (terms.size > 0 && question.includes(label)) return 65;

  const courseScore = courseEvidence(facts, words);
  if (facts.groupName && question.includes(normalize(facts.groupName))) return 42 + courseScore;
  if (courseScore) return courseScore;

  let primaryMatches = 0;
  for (const term of terms) {
    if (words.has(term)) primaryMatches++;
  }

  let extraMatches = 0;
  for (const term of extraTerms) {
    if (words.has(term)) extraMatches++;
  }

  // Cho phép khớp 1 từ đặc trưng trên tên giảng viên khi hỏi bằng "thầy/cô" hoặc 1 từ dài >= 4 ký tự.
  if (primaryMatches === 1 && terms.size > 3 && reference.kind !== "lecturer") {
    const matchedSingle = [...terms].find(term => words.has(term)) || "";
    if (matchedSingle.length < 4 && extraMatches === 0) return 0;
  }

  let score = 0;
  if (primaryMatches > 0) score += (7 * primaryMatches) / Math.sqrt(Math.max(1, terms.size));
  if (extraMatches > 0) score += Math.min(20, 3.5 * extraMatches);

  // Cộng thêm điểm cho bản ghi tổng quan khi câu hỏi liệt kê toàn hệ thống (không nêu đích danh thực thể cụ thể).
  if (reference.kind === "page" && /(nhom nghien cuu|bao nhieu|tong so|thong ke|thanh vien|do an|giang vien huong dan)/i.test(question)) {
    score += 18;
  }
  return score;
}

/**
 * Chấm điểm ngữ cảnh trang đang mở và nguồn đã nhắc ở lượt trước.
 * Chỉ ưu tiên mạnh ngữ cảnh khi người dùng chưa hỏi sang thực thể mới rõ ràng.
 * @param {object} record Bản ghi nguồn.
 * @param {object} context Định danh trang hiện tại.
 * @param {Set<string>} priorReferences Tập khóa nguồn trước đó.
 * @param {boolean} hasDirectMatch Đã có thực thể khớp trực tiếp từ câu hỏi hiện tại.
 * @returns {number} Điểm ngữ cảnh.
 */
function contextScore(record, context, priorReferences, hasDirectMatch) {
  const { reference } = record;
  const multiplier = hasDirectMatch ? 0.03 : 1;
  let score = priorReferences.has(referenceKey(reference)) ? 26 * multiplier : 0;

  if (reference.kind === "course" && context.course && reference.code === context.course) score += 80 * multiplier;
  if (reference.kind === "lecturer" && context.email && reference.email === context.email) score += 32 * multiplier;
  if (reference.kind === "topic" && context.email && reference.email === context.email && !context.topic) score += 20 * multiplier;
  if (reference.kind === "topic" && context.group && reference.group === context.group && !context.topic) score += 8 * multiplier;

  if (reference.group && context.group && reference.group === context.group) {
    if (reference.topic === context.topic && reference.email === context.email) {
      score += (reference.kind === "topic" ? 72 : 15) * multiplier;
    }
  }
  return score;
}

/**
 * Chọn tối đa các nguồn liên quan nhất từ dữ liệu UIT Discovery theo câu hỏi, trang đang xem và lịch sử gần nhất.
 * @param {string} question Câu hỏi người dùng.
 * @param {object} context Ngữ cảnh trang đã kiểm tra.
 * @param {object[]} references Nguồn tham chiếu gần nhất.
 * @param {object[]} [history=[]] Lịch sử hội thoại gần nhất.
 * @returns {object[]} Danh sách bản ghi đã xếp hạng.
 */
export function selectSources(question, context, references = [], history = []) {
  const query = normalize(question);
  const words = keywords(question);
  const lookupContext = { ...context, email: normalizeEmail(context.email) };
  const priorReferences = new Set();
  for (const reference of references) priorReferences.add(referenceKey(reference));

  // Trích từ khóa từ 2 lượt hỏi gần nhất để hỗ trợ đại từ thay thế ("môn đó", "thầy đó", "đề tài này").
  const previousWords = new Set();
  for (const entry of history.slice(-4)) {
    if (entry.role !== "user") continue;
    for (const word of keywords(entry.text)) previousWords.add(word);
  }
  const hasPronounReference = /\b(nay|do|tren|them|khac|nua|day|vua noi)\b/.test(query);
  const isFollowUp = words.size <= 7 || hasPronounReference;
  const isRankingLecturerQuery = /(do so|thanh tich|xep hang|top|cao nhat|nhieu nhat|nhieu bai|nhieu cong bo|nhieu trich dan|noi bat|uy tin|tot nhat|tieu bieu|chi so|h.?index|trich dan|citation|cong bo|publication|so sanh|tat ca giang vien|danh sach giang vien|giang vien nao)/.test(query);
  const isBroadTopicQuery = /(tat ca de tai|danh sach de tai|nhieu de tai|bao quat|tong hop|nhung de tai nao)/.test(query);

  // Chấm điểm trực tiếp trước để biết câu hỏi có đang trỏ sang một thực thể mới rõ ràng hay không.
  const preliminary = [];
  let maxDirectScore = 0;
  for (const record of records) {
    let direct = matchScore(record, query, words);
    // Khi người dùng hỏi xếp hạng/bao quát giảng viên, nạp thêm điểm thành tích nghiên cứu cho đủ cả 16 hồ sơ.
    if (isRankingLecturerQuery && record.reference.kind === "lecturer") {
      direct += lecturerResearchScore(record.facts);
    }
    if (direct > maxDirectScore) maxDirectScore = direct;
    preliminary.push({ record, direct });
  }
  // Nếu câu hỏi tự thân đã khớp được tên lab/nhóm/đề tài/giảng viên (và không dùng đại từ chỉ trỏ trang hiện tại), hạ ngữ cảnh trang cũ xuống làm tie-breaker.
  const hasDirectMatch = (maxDirectScore >= 3.5 || isRankingLecturerQuery) && !hasPronounReference;

  const matches = [];
  for (const { record, direct } of preliminary) {
    const ctx = contextScore(record, lookupContext, priorReferences, hasDirectMatch);
    let historyScore = 0;
    if (isFollowUp && maxDirectScore < 42) {
      const code = record.reference.code?.toLowerCase();
      if (code && previousWords.has(code)) historyScore += 22;
      else historyScore += courseEvidence(record.facts, previousWords) / 5;
      for (const term of record.terms) {
        if (previousWords.has(term)) historyScore += 1.8;
      }
    }
    const score = direct + ctx + historyScore;
    if (score > 0) matches.push({ record, score });
  }
  matches.sort(compareScore);

  // Mở rộng giới hạn giảng viên lên đủ 16 người khi cần so sánh/xếp hạng nghiên cứu, và giữ chống trùng node.
  const limits = {
    topic: isBroadTopicQuery ? 10 : 4,
    lecturer: isRankingLecturerQuery ? 16 : 3,
    course: 4,
    node: 8,
    page: 2,
  };
  const nodeLabelCounts = new Map();
  const result = [];
  for (const { record } of matches) {
    const kind = record.reference.kind;
    if (!limits[kind] || limits[kind] <= 0) continue;
    if (kind === "node") {
      const seen = nodeLabelCounts.get(record.label) || 0;
      if (seen >= 2) continue;
      nodeLabelCounts.set(record.label, seen + 1);
    }
    result.push(record);
    limits[kind]--;
  }
  return result;
}

/** Sắp xếp điểm liên quan giảm dần. @param {object} first Mục A. @param {object} second Mục B. @returns {number} Độ chênh điểm. */
function compareScore(first, second) {
  return second.score - first.score;
}
