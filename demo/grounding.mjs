/** @file Lập chỉ mục và chọn nguồn từ dữ liệu UIT Discovery. */
import { readFileSync } from "node:fs";

/** Đọc dữ liệu của website. @param {string} name Tên tệp. @returns {object} Dữ liệu JSON. */
function readData(name) {
  return JSON.parse(readFileSync(new URL("../data/" + name, import.meta.url), "utf8"));
}

/** Bỏ dấu tiếng Việt khi tìm kiếm. @param {string} text Văn bản. @returns {string} Văn bản chuẩn hóa. */
function normalize(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().trim();
}

/** Chuẩn hóa email như data.js. @param {string} value Email. @returns {string} Email dùng đối chiếu. */
function normalizeEmail(value = "") {
  const email = value.trim().toLowerCase();
  // Đồng bộ alias cho các liên kết hồ sơ cũ.
  return email === "hunglkt@uit.edu.vn" ? "hunglk@uit.edu.vn" : email;
}

const stopWords = new Set("ai anh ban bao biet bo ca cai can cho co con cua da dang day de den do duoc em gi giup hay hoc hoi khong la lam mon mot nao nay nen nhat nhung nhu noi toi trang trong va ve voi tu".split(" "));

/** Lấy từ khóa tìm kiếm. @param {string} text Văn bản. @returns {Set<string>} Từ khóa phân biệt. */
function keywords(text) {
  const tokens = normalize(text).match(/[a-z0-9]+/g) || [];
  const result = new Set();
  for (const token of tokens) {
    if (token.length >= 2 && !stopWords.has(token)) result.add(token);
  }
  return result;
}

/** Lập bản ghi tìm kiếm. @param {object} reference Định danh liên kết. @param {object} facts Dữ kiện. @returns {object} Bản ghi. */
function makeRecord(reference, facts) {
  return { reference, facts, label: normalize(reference.label), terms: keywords(reference.label) };
}

/**
 * Trải cây kỹ năng và giữ thứ tự đường dẫn.
 * @param {object[]} records Chỉ mục.
 * @param {object[]} nodes Các node cùng cấp.
 * @param {object} topic Tham chiếu chủ đề cha.
 * @param {string} parentPath Đường dẫn cấp trước.
 * @param {string[]} ancestors Tên các node cha.
 * @returns {void}
 */
function appendNodes(records, nodes, topic, parentPath = "", ancestors = []) {
  for (const [index, node] of nodes.entries()) {
    const path = parentPath ? parentPath + "." + index : String(index);
    records.push(makeRecord({ ...topic, kind: "node", path, label: node.name }, {
      ancestors,
      outcome: node.outcome,
      subjects: node.subjects || [],
      prerequisites: (node.children || []).map(getName),
    }));
    appendNodes(records, node.children || [], topic, path, [...ancestors, node.name]);
  }
}

/** Lập chỉ mục từ các nguồn chuẩn. @returns {object[]} Bản ghi tìm kiếm. */
function buildIndex() {
  const records = [];
  const topicsByEmail = new Map();
  for (const { group, topics } of readData("research-data.json").groups) {
    for (const topic of topics) {
      const reference = { kind: "topic", group: group.id, topic: topic.name, email: normalizeEmail(topic.lecturer.email), label: topic.name };
      const nodes = [];
      appendNodes(nodes, topic.keywords || [], reference);
      records.push(makeRecord(reference, {
        groupName: group.name,
        lecturer: topic.lecturer.name,
        roadmap: nodes.map(roadmapSummary),
      }));
      records.push(...nodes);
      const assignedTopics = topicsByEmail.get(reference.email) || [];
      assignedTopics.push({ group: group.name, topic: topic.name });
      topicsByEmail.set(reference.email, assignedTopics);
    }
  }

  for (const lecturer of readData("lecturers.json").lecturers) {
    const email = normalizeEmail(lecturer.email);
    records.push(makeRecord({ kind: "lecturer", email, label: lecturer.name }, {
      labs: (lecturer.labs || []).map(getName),
      metrics: lecturer.research?.metrics,
      scholar: Boolean(lecturer.research?.scholarUrl),
      orcid: lecturer.research?.orcid,
      topics: topicsByEmail.get(email) || [],
    }));
  }

  for (const course of readData("courses.json")) {
    records.push(makeRecord({ kind: "course", code: course.code, label: course.name }, {
      department: course.dept,
      block: course.knowledgeBlock,
      type: course.courseType,
      majors: course.majors,
      description: String(course.description || "").slice(0, 650),
    }));
  }
  return records;
}

/** Đọc tên từ cấu trúc nguồn. @param {object} item Mục nguồn. @returns {string} Tên. */
function getName(item) {
  return item.name;
}

/** Attach the relevant prerequisites and subjects to each topic candidate. @param {object} node Indexed node. @returns {object} Roadmap summary. */
function roadmapSummary(node) {
  return { name: node.reference.label, prerequisites: node.facts.prerequisites, subjects: node.facts.subjects };
}

/** Score an exact course code against the assigned subjects. @param {object} facts Record facts. @param {Set<string>} words Course tokens. @returns {number} Match score. */
function courseEvidence(facts, words) {
  const subjects = facts.subjects || facts.roadmap?.flatMap(node => node.subjects) || [];
  for (const subject of subjects) {
    const code = subject.match(/^([a-z]+\d+[a-z]?)\s*-/i)?.[1].toLowerCase();
    if (code && words.has(code)) return 55;
  }
  return 0;
}

const records = buildIndex();

/** Tạo khóa tham chiếu đối chiếu nguồn. @param {object} ref Tham chiếu. @returns {string} Khóa. */
function referenceKey(ref) {
  if (ref.kind === "course") return JSON.stringify(["course", ref.code]);
  if (ref.kind === "lecturer") return JSON.stringify(["lecturer", ref.email]);
  return JSON.stringify([ref.kind, ref.group, ref.topic, ref.email, ref.path]);
}

/**
 * Đo độ liên quan của câu hỏi với nhãn nguồn.
 * @param {object} record Bản ghi nguồn.
 * @param {string} question Câu hỏi chuẩn hóa.
 * @param {Set<string>} words Từ khóa.
 * @returns {number} Điểm văn bản.
 */
function matchScore(record, question, words) {
  const { reference, facts, label, terms } = record;
  if (reference.code && words.has(reference.code.toLowerCase())) return 120;
  if (reference.email && reference.kind === "lecturer" && question.includes(reference.email)) return 120;
  if (terms.size > 0 && question.includes(label)) return 60;
  const courseScore = courseEvidence(facts, words);
  if (facts.groupName && question.includes(normalize(facts.groupName))) return 36 + courseScore;
  if (courseScore) return courseScore;
  let matches = 0;
  for (const term of terms) {
    if (words.has(term)) matches++;
  }
  // Một từ quá ngắn hoặc chung thường trùng nhiều chủ đề.
  if (matches === 0 || (matches === 1 && terms.size > 3)) return 0;
  return 6 * matches / Math.sqrt(terms.size);
}

/**
 * Ưu tiên trang đang mở, thực thể nêu rõ và nguồn đã trích dẫn trước đó.
 * @param {object} record Bản ghi nguồn.
 * @param {object} context Định danh trang.
 * @param {Set<string>} priorReferences Nguồn trước đó.
 * @returns {number} Điểm ngữ cảnh.
 */
function contextScore(record, context, priorReferences) {
  const { reference } = record;
  let score = priorReferences.has(referenceKey(reference)) ? 30 : 0;
  if (reference.kind === "course" && reference.code === context.course) score += 85;
  if (reference.kind === "lecturer" && reference.email === context.email) score += 28;
  if (reference.kind === "topic" && reference.email === context.email && !context.topic) score += 18;
  if (reference.group && reference.group === context.group) {
    if (reference.topic === context.topic && reference.email === context.email) {
      score += reference.kind === "topic" ? 70 : 13;
    } else if (!context.topic && reference.kind === "topic") {
      score += 4;
    }
  }
  return score;
}

/**
 * Chọn nguồn từ JSON. Chỉ dùng định danh từ máy khách để đối chiếu chỉ mục.
 * @param {string} question Câu hỏi.
 * @param {object} context Định danh trang đã kiểm tra.
 * @param {object[]} references Nguồn máy khách nhắc lại.
 * @param {object[]} history Lịch sử hội thoại đã giới hạn.
 * @returns {object[]} Nguồn đã sắp thứ tự.
 */
export function selectSources(question, context, references, history = []) {
  const query = normalize(question);
  const words = keywords(query);
  const lookupContext = { ...context, email: normalizeEmail(context.email) };
  const priorReferences = new Set();
  for (const reference of references) priorReferences.add(referenceKey(reference));

  // Mã học phần trong lượt hỏi trước giúp hiểu những câu như “môn đó bắt buộc không?”.
  const previousQuestions = new Set();
  for (const entry of history.slice(-4)) {
    if (entry.role !== "user") continue;
    for (const word of keywords(entry.text)) previousQuestions.add(word);
  }
  const matches = [];
  for (const record of records) {
    const code = record.reference.code?.toLowerCase();
    const historyScore = code && previousQuestions.has(code) ? 22 : courseEvidence(record.facts, previousQuestions) / 5;
    const score = matchScore(record, query, words) + contextScore(record, lookupContext, priorReferences) + historyScore;
    if (score > 0) matches.push({ record, score });
  }
  matches.sort(compareScore);

  // Giới hạn dữ liệu gửi đi và cho các loại nguồn cùng xuất hiện trong câu trả lời.
  const limits = { topic: 4, lecturer: 3, course: 4, node: 8 };
  const result = [];
  for (const { record } of matches) {
    const kind = record.reference.kind;
    if (limits[kind] > 0) {
      result.push(record);
      limits[kind]--;
    }
  }
  return result;
}

/** Sắp điểm giảm dần. @param {object} first Mục A. @param {object} second Mục B. @returns {number} Chênh lệch. */
function compareScore(first, second) {
  return second.score - first.score;
}
