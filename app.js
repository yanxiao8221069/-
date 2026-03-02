/**
 * 简历筛选工具 - 核心逻辑
 * 支持 PDF 上传 + 关键词匹配评分
 */

// PDF.js Worker 配置
if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

// 关键词库（游戏设计岗位）
const KEYWORDS = {
  gameExp: [
    '游戏', '手游', '端游', '策划', '设计', '互联网', '游戏公司',
    '游戏行业', '游戏开发', '项目经验', '年经验', '工作经验'
  ],
  projectExp: [
    '参与', '主导', '负责', '项目', '上线', '发布', '完整项目',
    '从0到1', '独立完成', '团队', '协作'
  ],
  tools: [
    'Unity', 'Unreal', 'UE4', 'UE5', '策划工具', 'Excel', 'Axure',
    'Figma', '原型', '流程图', '思维导图'
  ],
  design: [
    'GDD', '游戏设计文档', '系统设计', '数值设计', '关卡设计',
    '玩法设计', '用户体验', '原型设计', '需求分析'
  ],
  portfolio: [
    '作品集', '作品', 'Demo', '原型', '链接', 'github', 'behance'
  ]
};

// 状态
let candidates = [];
let rules = {
  gameExp: 8,
  projectExp: 9,
  tools: 7,
  design: 9,
  portfolio: 10
};

/**
 * 根据简历内容计算各维度得分（0-1）
 */
function analyzeResume(content, hasPortfolio) {
  const contentLower = (content || '').toLowerCase();
  const scores = {};

  for (const [rule, keywords] of Object.entries(KEYWORDS)) {
    let matchCount = 0;
    for (const kw of keywords) {
      if (contentLower.includes(kw.toLowerCase())) matchCount++;
    }
    // 每个维度最多匹配5个关键词即满分
    scores[rule] = Math.min(1, matchCount / 5);
  }

  // 作品集链接单独加分
  if (hasPortfolio) {
    scores.portfolio = Math.max(scores.portfolio, 0.8);
  }

  return scores;
}

/**
 * 计算加权总分
 */
function calculateTotalScore(dimensionScores) {
  let total = 0;
  let weightSum = 0;
  for (const [rule, weight] of Object.entries(rules)) {
    const dimScore = dimensionScores[rule] || 0;
    total += dimScore * weight;
    weightSum += weight;
  }
  return Math.round((total / weightSum) * 100);
}

/**
 * 提取匹配到的标签
 */
function extractTags(content, dimensionScores) {
  const tags = [];
  const contentLower = (content || '').toLowerCase();

  for (const [rule, keywords] of Object.entries(KEYWORDS)) {
    if (dimensionScores[rule] > 0.2) {
      const matched = keywords.find(kw => contentLower.includes(kw.toLowerCase()));
      if (matched) tags.push(matched);
    }
  }
  return tags.slice(0, 5); // 最多显示5个
}

/**
 * 添加候选人
 */
function addCandidate() {
  const name = document.getElementById('candidateName').value.trim();
  const content = document.getElementById('resumeContent').value.trim();
  const portfolioUrl = document.getElementById('portfolioUrl').value.trim();

  if (!name || !content) {
    alert('请填写姓名和简历内容');
    return;
  }

  const dimensionScores = analyzeResume(content, !!portfolioUrl);
  const totalScore = calculateTotalScore(dimensionScores);
  const tags = extractTags(content, dimensionScores);

  candidates.push({
    id: Date.now(),
    name,
    content,
    portfolioUrl,
    dimensionScores,
    totalScore,
    tags
  });

  // 清空输入
  document.getElementById('candidateName').value = '';
  document.getElementById('resumeContent').value = '';
  document.getElementById('portfolioUrl').value = '';

  renderCandidates();
  updateCount();
}

/**
 * 重新筛选（根据当前规则重新计算）
 */
function rescreen() {
  candidates.forEach(c => {
    const dimensionScores = analyzeResume(c.content, !!c.portfolioUrl);
    c.totalScore = calculateTotalScore(dimensionScores);
    c.dimensionScores = dimensionScores;
  });
  renderCandidates();
}

/**
 * 渲染候选人列表
 */
function renderCandidates() {
  const listEl = document.getElementById('candidatesList');
  const emptyEl = document.getElementById('emptyState');

  if (candidates.length === 0) {
    listEl.innerHTML = '';
    listEl.appendChild(emptyEl);
    return;
  }

  emptyEl.remove();

  const passScore = parseInt(document.getElementById('passScore').value) || 60;
  const sorted = [...candidates].sort((a, b) => b.totalScore - a.totalScore);

  listEl.innerHTML = sorted.map(c => {
    const pass = c.totalScore >= passScore;
    const preview = c.content.slice(0, 80) + (c.content.length > 80 ? '...' : '');
    const tagHtml = c.tags.map(t => `<span class="tag">${t}</span>`).join('');
    return `
      <div class="candidate-card ${pass ? 'pass' : 'fail'}" data-id="${c.id}">
        <div class="candidate-header">
          <span class="candidate-name">${escapeHtml(c.name)}</span>
          <span class="candidate-score ${pass ? 'pass' : 'fail'}">${c.totalScore}分</span>
        </div>
        <div class="candidate-preview">${escapeHtml(preview)}</div>
        ${c.tags.length ? `<div class="candidate-tags">${tagHtml}</div>` : ''}
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function updateCount() {
  const countEl = document.querySelector('.candidate-count');
  if (countEl) countEl.textContent = `${candidates.length} 人`;
}

/**
 * 规则滑块同步
 */
function initRuleSliders() {
  document.querySelectorAll('.rule-weight').forEach(slider => {
    slider.addEventListener('input', (e) => {
      const rule = e.target.dataset.rule;
      const value = parseInt(e.target.value);
      rules[rule] = value;
      e.target.nextElementSibling.textContent = value;
      if (candidates.length > 0) rescreen();
    });
  });
}

/**
 * 分数线变化时重新渲染
 */
function initPassScore() {
  document.getElementById('passScore').addEventListener('change', () => {
    if (candidates.length > 0) renderCandidates();
  });
}

/**
 * 从 PDF 提取文本
 */
async function extractTextFromPdf(file) {
  if (typeof pdfjsLib === 'undefined') {
    throw new Error('PDF 解析库未加载，请刷新页面重试');
  }
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;
  let fullText = '';
  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    fullText += content.items.map(item => item.str).join(' ') + ' ';
  }
  return fullText.trim();
}

/**
 * 从文件名尝试提取姓名（如：张三_简历.pdf -> 张三）
 */
function extractNameFromFilename(filename) {
  const name = filename.replace(/\.pdf$/i, '').replace(/_|简历|resume|CV/gi, ' ').trim();
  const parts = name.split(/\s+/);
  return parts[0] || '';
}

/**
 * 解析并添加 PDF 候选人
 */
async function parseAndAddPdfs() {
  const input = document.getElementById('pdfInput');
  const files = input.files;
  if (!files || files.length === 0) return;

  const parseBtn = document.getElementById('parsePdf');
  parseBtn.disabled = true;
  parseBtn.textContent = '解析中...';

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const text = await extractTextFromPdf(file);
      const name = extractNameFromFilename(file.name) || `候选人${candidates.length + 1}`;

      const dimensionScores = analyzeResume(text, false);
      const totalScore = calculateTotalScore(dimensionScores);
      const tags = extractTags(text, dimensionScores);

      candidates.push({
        id: Date.now() + i,
        name,
        content: text,
        portfolioUrl: '',
        dimensionScores,
        totalScore,
        tags,
        fileName: file.name
      });
    }
    renderCandidates();
    updateCount();
    input.value = '';
    document.getElementById('fileNames').textContent = '';
    document.getElementById('dropText').style.display = 'block';
  } catch (err) {
    alert('PDF 解析失败：' + (err.message || '请确保是有效的 PDF 文件'));
  } finally {
    parseBtn.disabled = false;
    parseBtn.textContent = '解析并添加';
  }
}

/**
 * 初始化 PDF 上传
 */
function initPdfUpload() {
  const dropZone = document.getElementById('pdfDropZone');
  const pdfInput = document.getElementById('pdfInput');
  const fileNames = document.getElementById('fileNames');
  const dropText = document.getElementById('dropText');
  const parseBtn = document.getElementById('parsePdf');

  dropZone.addEventListener('click', () => pdfInput.click());

  pdfInput.addEventListener('change', () => {
    const files = pdfInput.files;
    if (files.length > 0) {
      fileNames.textContent = `已选 ${files.length} 个文件：${Array.from(files).map(f => f.name).join(', ')}`;
      dropText.style.display = 'none';
      parseBtn.disabled = false;
    }
  });

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files).filter(f => f.name.toLowerCase().endsWith('.pdf'));
    if (files.length > 0) {
      const dt = new DataTransfer();
      files.forEach(f => dt.items.add(f));
      pdfInput.files = dt.files;
      fileNames.textContent = `已选 ${files.length} 个文件：${files.map(f => f.name).join(', ')}`;
      dropText.style.display = 'none';
      parseBtn.disabled = false;
    } else {
      alert('请上传 PDF 格式文件');
    }
  });

  parseBtn.addEventListener('click', parseAndAddPdfs);
}

// 初始化
document.getElementById('addCandidate').addEventListener('click', addCandidate);
document.getElementById('rescreen').addEventListener('click', rescreen);
initRuleSliders();
initPassScore();
initPdfUpload();

// 添加一些示例数据便于演示
function addDemoData() {
  const demos = [
    { name: '张三', content: '5年游戏策划经验，参与过《王者荣耀》相关项目，熟悉Unity和Unreal引擎，有完整GDD撰写经验，主导过3款手游从0到1的设计与上线。擅长系统设计和数值平衡。作品集：个人独立Demo 2个。', portfolio: true },
    { name: '李四', content: '应届毕业生，游戏设计专业，有Unity基础，参与过学校游戏开发项目，完成过小型关卡设计。熟悉Axure原型工具，有GDD撰写经验。', portfolio: false },
    { name: '王五', content: '3年互联网产品经验，2年游戏策划经验。负责过卡牌游戏系统设计，熟悉Excel数值表，有完整项目上线经验。参与过《XX传奇》项目。', portfolio: true }
  ];

  demos.forEach(d => {
    document.getElementById('candidateName').value = d.name;
    document.getElementById('resumeContent').value = d.content;
    document.getElementById('portfolioUrl').value = d.portfolio ? 'https://example.com/portfolio' : '';
    addCandidate();
  });
}

// 演示数据按钮
document.getElementById('loadDemo').addEventListener('click', () => {
  if (candidates.length > 0 && !confirm('将清空现有数据并加载演示，是否继续？')) return;
  candidates = [];
  addDemoData();
});
