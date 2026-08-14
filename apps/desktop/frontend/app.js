let lastProgress = 1;
let startupFailed = false;
let diagnosticText = '';

const recoveryGuidance = (category) => ({
  security: '安全软件或 Windows 文件保护暂时阻止了运行环境。请先重试；若仍失败，请在安全软件中允许 DeepSeek Harness，或复制诊断信息反馈。',
  storage: '磁盘空间不足或文件无法写入。请释放系统盘空间并确认当前账户可写入本地应用目录，然后重试。',
  package: '安装包内的运行环境不完整或已损坏。请重新下载安装包；若仍失败，请复制诊断信息反馈。',
  timeout: '本地服务未在预期时间内就绪。请重试；若仍失败，请打开诊断目录并反馈日志。',
  general: '请先重试初始化。若仍失败，可复制诊断信息或打开诊断目录，反馈时无需提供账号密钥或聊天内容。',
})[category] ?? '请先重试初始化；若仍失败，请复制诊断信息反馈。';

window.__dshDesktopStartupReset = () => {
  startupFailed = false;
  diagnosticText = '';
  lastProgress = 1;
  const progress = document.getElementById('progress');
  progress.classList.remove('failed');
  progress.removeAttribute('aria-invalid');
  progress.value = 1;
  document.getElementById('progress-value').textContent = '1%';
  document.getElementById('details').hidden = true;
  document.getElementById('recovery').hidden = true;
  document.getElementById('recovery-feedback').textContent = '';
};

window.__dshDesktopStartupProgress = ({ value, zh, en }) => {
  if (startupFailed) return;

  const incoming = Number(value);
  const bounded = Number.isFinite(incoming)
    ? Math.max(lastProgress, Math.min(100, Math.round(incoming)))
    : lastProgress;
  lastProgress = bounded;

  document.getElementById('status-zh').textContent = zh;
  document.getElementById('status-en').textContent = en;
  const progress = document.getElementById('progress');
  progress.setAttribute('aria-valuenow', String(bounded));
  progress.setAttribute('aria-valuetext', `${bounded}%，${zh}`);
  progress.removeAttribute('aria-invalid');
  progress.value = bounded;
  progress.textContent = `${bounded}%`;
  document.getElementById('progress-value').textContent = `${bounded}%`;
  const stages = [...document.querySelectorAll('.stages li')];
  for (const stage of stages) {
    const threshold = Number(stage.dataset.threshold);
    stage.classList.toggle('complete', bounded >= threshold);
    stage.classList.remove('active');
  }
  stages.find(stage => !stage.classList.contains('complete'))?.classList.add('active');
};

window.__dshDesktopStartupError = (payload) => {
  startupFailed = true;
  const message = typeof payload === 'string' ? payload : payload.message;
  const category = typeof payload === 'string' ? 'general' : payload.category;
  diagnosticText = typeof payload === 'string' ? payload : payload.diagnostics;
  document.getElementById('status-zh').textContent = 'DeepSeek Harness 启动失败。';
  document.getElementById('status-en').textContent = 'DeepSeek Harness failed to start.';
  const progress = document.getElementById('progress');
  progress.classList.add('failed');
  progress.setAttribute('aria-invalid', 'true');
  progress.setAttribute('aria-valuenow', String(lastProgress));
  progress.setAttribute('aria-valuetext', `启动失败，进度冻结在 ${lastProgress}%`);
  document.getElementById('progress-value').textContent = `${lastProgress}% · 需要处理`;
  const details = document.getElementById('details');
  details.textContent = message;
  details.hidden = false;
  const recovery = document.getElementById('recovery');
  document.getElementById('recovery-guidance').textContent = recoveryGuidance(category);
  recovery.hidden = false;
};

document.getElementById('copy-diagnostics').addEventListener('click', async () => {
  const feedback = document.getElementById('recovery-feedback');
  try {
    await navigator.clipboard.writeText(diagnosticText);
    feedback.textContent = '诊断信息已复制。';
  } catch {
    feedback.textContent = '无法自动复制；请打开诊断目录并发送 startup-latest.txt。';
  }
});
